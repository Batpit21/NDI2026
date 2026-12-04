// The game (SPEC 6): one scene that loads rooms from /api, moves the player
// tile by tile, handles doors, stairs, exhibits, shots, effects, the countdown,
// the score, and sends every museum:* event of SPEC 5.4.
import * as ex from 'excalibur';
import { emit, type NearestExit } from '../events';
import { ActiveEffects, currentEffect, durationOf, labelOf, parseEffect, type Effect } from '../systems/effects';
import { Glitch, reducedMotion } from '../systems/glitch';
import { postScore } from '../systems/leaderboard';
import { completedSequence } from '../systems/sequences';
import { playEffectSound } from '../systems/sound';
import { IDLE_S, POINTS, Run, SHOT_COOLDOWN_MS, TIMER_LOW_AT, WALL_PENALTY_S } from '../systems/state';
import { loadRoom, roomPath, splitRoomId, type MuseumInfo, type Room } from './api';
import { Hud } from './hud';
import { ANOMALY, BREAKABLE, EXIT, STAIRS_DOWN, STAIRS_UP, WALL, blocks, isDoor, isExhibit, isStairs } from './legend';
import { DIRS, OPPOSITE, Player, type Facing } from './player';
import { endScreen } from './screens';
import { RoomView, Tiles, TILE } from './room-view';
import { Resources } from './resources';

/** Vision radius while a fog:S effect runs, in tiles. */
const FOG_RADIUS = 2.5;
/** Anomaly A6: the elevator display shows -1 for 300 ms every 90 s. */
const A6_EVERY_MS = 90_000;
const A6_FLASH_MS = 300;
/** Bullet speed: milliseconds per tile. */
const BULLET_MS = 35;

const MOVE_KEYS: Array<[ex.Keys[], Facing]> = [
	[[ex.Keys.Up, ex.Keys.W], 'up'],
	[[ex.Keys.Down, ex.Keys.S], 'down'],
	[[ex.Keys.Left, ex.Keys.A], 'left'],
	[[ex.Keys.Right, ex.Keys.D], 'right']
];
// Keys are physical (KeyboardEvent.code): W A S D are Z Q S D on an AZERTY keyboard.

export class GameScene extends ex.Scene {
	private tiles!: Tiles;
	private view: RoomView | null = null;
	private room: Room | null = null;
	private player = new Player();
	private effects = new ActiveEffects();
	private glitch!: Glitch;
	/** Broken walls per room, "x,y", kept for the whole run. */
	private broken = new Map<string, Set<string>>();
	private busy = true;
	private paused = false;
	private uiFocus = false;
	private lastShotMs = -Infinity;
	private lastInputMs = performance.now();
	private nextIdleS = IDLE_S;
	/** Anomaly A6: the floor display shows -1 until this run time. */
	private a6UntilMs = 0;
	private a6Count = 0;
	private fogShown = false;
	private onTileKey = '';

	constructor(
		private museum: MuseumInfo,
		private run: Run,
		private hud: Hud
	) {
		super();
	}

	onInitialize(engine: ex.Engine): void {
		this.tiles = new Tiles();
		this.glitch = new Glitch(engine.canvas, () => this.camera);
		this.add(this.player);
		this.hud.setTimer(this.run.chrono ? this.run.secondsLeft : null);
		this.hud.setScore(this.run.chrono ? 0 : null);

		window.addEventListener('museum:mascot:hammer', () => this.hammer());
		window.addEventListener('museum:ui:focus', (e) => (this.uiFocus = e.detail.focused));
		const count = () => {
			this.run.clicks++;
			this.lastInputMs = performance.now();
			this.nextIdleS = IDLE_S;
		};
		document.addEventListener('pointerdown', count);
		document.addEventListener('keydown', count);

		emit('museum:game:start', { countdownSeconds: this.run.chrono ? this.museum.countdownSeconds : 0 });
		const hall = this.museum.floors.find((f) => f.id === 0)?.rooms[0] ?? '0:1';
		void this.enterRoom(hall, null);
	}

	// ---------------------------------------------------------------- rooms

	/** Loads a room and puts the player at the door leading back to `from`, else at @. */
	private async enterRoom(id: string, from: string | null): Promise<boolean> {
		this.busy = true;
		await this.hud.fade(true);
		const room = await loadRoom(id);
		if (!room) {
			this.hud.toast('Cette porte ne mène nulle part. Pour l’instant.');
			await this.hud.fade(false);
			this.busy = false;
			return false;
		}
		this.view?.destroy();
		this.room = room;
		let broken = this.broken.get(id);
		if (!broken) this.broken.set(id, (broken = new Set()));
		this.view = new RoomView(this, this.tiles, room, broken);

		const spawn = this.spawnFor(this.view, room, from);
		this.player.placeAt(spawn.x, spawn.y);
		this.fitCamera(this.view);
		this.hud.showExhibit(null);
		this.onTileKey = '';

		// Floor first, then room (SPEC 5.4).
		const floorKey = String(room.floor);
		const firstFloor = !this.run.floorsVisited.has(floorKey);
		this.run.floorsVisited.add(floorKey);
		if (typeof room.floor === 'number') emit('museum:floor:enter', { floor: room.floor, firstVisit: firstFloor });
		if (floorKey === '-1' && firstFloor) {
			// Found the archive: +200 and the ◆ on the leaderboards.
			this.run.foundArchive = true;
			this.addPoints(POINTS.archive);
		}
		const firstRoom = !this.run.roomsVisited.has(id);
		this.run.roomsVisited.add(id);
		if (firstRoom) this.addPoints(id === 'x:67' ? POINTS.newRoom + POINTS.secretRoom : POINTS.newRoom);
		emit('museum:room:enter', { roomId: id, firstVisit: firstRoom });
		if (firstRoom) {
			const msg = room.events?.find((e) => e.on === 'enter' && e.type === 'message' && e.text);
			if (msg?.text) this.hud.toast(msg.text, 7000);
		}
		this.hud.setRoom(`Salle ${id} — ${room.title}`);
		this.updateFloorDisplay();
		history.replaceState(null, '', roomPath(id));
		this.arrived(false);
		await this.hud.fade(false);
		this.busy = false;
		return true;
	}

	private spawnFor(view: RoomView, room: Room, from: string | null): { x: number; y: number } {
		const leadsTo = (ch: string) =>
			isDoor(ch) ? room.doors?.[ch]?.to : ch === STAIRS_UP ? room.stairs?.up : ch === STAIRS_DOWN ? room.stairs?.down : undefined;
		return (
			(from ? view.find((ch) => leadsTo(ch) === from)[0] : undefined) ??
			view.find((ch) => ch === '@')[0] ??
			view.find((ch) => !blocks(ch))[0] ?? { x: 1, y: 1 }
		);
	}

	/** Shows the whole room, under the HUD bar. */
	private fitCamera(view: RoomView): void {
		const size = view.size;
		// The fixed resolution: engine.drawWidth is divided by the current zoom.
		const { width, height } = this.engine.screen.resolution;
		this.camera.pos = size.scale(0.5);
		this.camera.zoom = Math.min(width / size.x, (height * 0.86) / size.y);
	}

	private updateFloorDisplay(): void {
		const floor = this.run.elapsedMs < this.a6UntilMs ? '-1' : String(this.room?.floor ?? '');
		this.hud.setFloor(floor === 'x' ? '?' : floor);
	}

	// --------------------------------------------------------------- update

	onPreUpdate(engine: ex.Engine, elapsed: number): void {
		const kb = engine.input.keyboard;
		if (this.run.ended) return;
		if (!this.uiFocus && kb.wasPressed(ex.Keys.Escape)) {
			this.paused = !this.paused;
			this.hud.setPaused(this.paused);
		}
		if (this.paused) return;

		if (!this.busy) this.tick(elapsed);
		if (this.busy || this.uiFocus || this.run.ended || !this.view) return;

		if (kb.wasPressed(ex.Keys.Space)) this.shoot();
		if (kb.wasPressed(ex.Keys.E) || kb.wasPressed(ex.Keys.Enter) || kb.wasPressed(ex.Keys.NumpadEnter)) void this.interact();
		if (!this.player.moving) {
			for (const [keys, facing] of MOVE_KEYS) {
				if (keys.some((k) => kb.isHeld(k))) {
					this.tryMove(this.effects.has('invertControls') ? OPPOSITE[facing] : facing);
					break;
				}
			}
		}
	}

	/** Time passes: countdown, effects, glitches, A6, idle. */
	private tick(elapsed: number): void {
		const run = this.run;
		run.elapsedMs += elapsed;
		this.effects.update(run.elapsedMs);
		this.hud.setEffects(this.effects.list(run.elapsedMs));
		const fog = this.effects.has('fog');
		if (fog !== this.fogShown) this.updateFog();

		// Anomaly A6: -1 on the elevator display, every 90 s, briefly.
		const a6 = Math.floor(run.elapsedMs / A6_EVERY_MS);
		if (a6 > this.a6Count) {
			this.a6Count = a6;
			this.a6UntilMs = run.elapsedMs + (reducedMotion() ? 1500 : A6_FLASH_MS);
		}
		this.updateFloorDisplay();

		if (run.chrono) {
			run.countdownMs -= elapsed;
			const left = run.secondsLeft;
			for (const at of TIMER_LOW_AT) {
				if (left <= at && !run.timerLowSent.has(at)) {
					run.timerLowSent.add(at);
					emit('museum:timer:low', { secondsLeft: left });
				}
			}
			this.glitch.update(run.elapsedMs, left);
			this.hud.setWarning(reducedMotion() && left <= 60 ? `Mémoire instable : ${left} s` : null);
			this.hud.setTimer(left);
			this.hud.setScore(run.score);
			if (run.countdownMs <= 0) this.timeout();
		}

		const idleS = (performance.now() - this.lastInputMs) / 1000;
		if (idleS >= this.nextIdleS) {
			emit('museum:player:idle', { seconds: this.nextIdleS, nearest: this.nearestExit() ?? undefined });
			this.nextIdleS += IDLE_S;
		}
	}

	// ------------------------------------------------------------- movement

	private tryMove(facing: Facing): void {
		const view = this.view!;
		const d = DIRS[facing];
		const ch = view.at(this.player.tileX + d.x, this.player.tileY + d.y);
		if (blocks(ch)) {
			this.player.face(facing);
			return;
		}
		this.hud.showExhibit(null); // a description only while standing on its plinth
		this.player.step(facing, this.effects.speedFactor, () => this.arrived(true));
	}

	/** The player stands on a new tile. */
	private arrived(walked: boolean): void {
		const view = this.view;
		const room = this.room;
		if (!view || !room) return;
		this.updateFog();
		const { tileX: x, tileY: y } = this.player;
		const ch = view.at(x, y) ?? '';
		const key = `${room.id}/${x},${y}`;
		const fresh = key !== this.onTileKey;
		this.onTileKey = key;

		this.hud.hint(
			isExhibit(ch) && room.exhibits?.[ch]
				? 'E : lire la fiche de l’objet'
				: isStairs(ch)
					? `E : prendre l’escalier ${ch === STAIRS_UP ? '▲' : '▼'}`
					: null
		);
		if (!walked || !fresh) return;
		if (ch === ANOMALY) emit('museum:anomaly:near', { id: this.anomalyId(room) });
		if (isDoor(ch)) void this.crossDoor(ch);
		else if (ch === EXIT) void this.finish('exit');
	}

	/**
	 * For the idle hint (SPEC 8): the closest unvisited door, else the stairs,
	 * else any door. Breadth-first search over the walkable tiles.
	 */
	private nearestExit(): NearestExit | null {
		const view = this.view;
		const room = this.room;
		if (!view || !room) return null;
		const start = { x: this.player.tileX, y: this.player.tileY };
		const firstDir = new Map<string, Facing>();
		const steps = new Map<string, number>([[`${start.x},${start.y}`, 0]]);
		const queue = [start];
		const found: Record<'unvisited' | 'stairs' | 'door', NearestExit | null> = { unvisited: null, stairs: null, door: null };
		const names: Record<Facing, NearestExit['direction']> = { up: 'haut', down: 'bas', left: 'gauche', right: 'droite' };
		while (queue.length) {
			const p = queue.shift()!;
			const key = `${p.x},${p.y}`;
			const n = steps.get(key)!;
			const ch = view.at(p.x, p.y) ?? '';
			const dir = firstDir.get(key);
			if (n > 0 && dir) {
				const direction = names[dir];
				if (isDoor(ch)) {
					const to = room.doors?.[ch]?.to;
					const hint: NearestExit = { kind: 'door', label: ch, direction, steps: n };
					if (to && !this.run.roomsVisited.has(to)) found.unvisited ??= hint;
					found.door ??= hint;
				} else if (isStairs(ch)) {
					found.stairs ??= { kind: 'stairs', label: ch === STAIRS_UP ? '▲' : '▼', direction, steps: n };
				}
				// Doors and stairs are destinations, not corridors.
				if (isDoor(ch) || isStairs(ch)) continue;
			}
			for (const [facing, d] of Object.entries(DIRS) as Array<[Facing, { x: number; y: number }]>) {
				const nx = p.x + d.x;
				const ny = p.y + d.y;
				const nk = `${nx},${ny}`;
				if (steps.has(nk) || blocks(view.at(nx, ny))) continue;
				steps.set(nk, n + 1);
				firstDir.set(nk, n === 0 ? facing : (dir as Facing));
				queue.push({ x: nx, y: ny });
			}
		}
		return found.unvisited ?? found.stairs ?? found.door;
	}

	/** Which anomaly a "?" zone points to: an exhibit's (A3), else the secret wall (A1). */
	private anomalyId(room: Room): number {
		const tagged = Object.values(room.exhibits ?? {}).find((e) => e.anomaly)?.anomaly;
		if (tagged) return Number(tagged.replace(/\D/g, '')) || 0;
		return room.secretWalls?.length ? 1 : 0;
	}

	private updateFog(): void {
		this.fogShown = this.effects.has('fog');
		this.view?.setFog(this.fogShown ? { x: this.player.tileX, y: this.player.tileY } : null, FOG_RADIUS);
	}

	// ---------------------------------------------------------------- doors

	private async crossDoor(ch: string): Promise<void> {
		const room = this.room!;
		const door = room.doors?.[ch];
		if (!door) {
			this.hud.toast('Cette porte ne mène nulle part. Pour l’instant.');
			return;
		}
		const run = this.run;
		run.doors++;
		this.addPoints(POINTS.door);
		run.plaques = [...run.plaques, door.plaque].slice(-8);

		const raw = currentEffect(door, run.elapsedS);
		const effect = parseEffect(raw);
		const seq = completedSequence(run.plaques, this.museum.sequences);
		let target = seq ? seq.to : door.to;
		if (seq) {
			run.plaques = [];
			emit('museum:sequence', { plaques: seq.plaques, to: seq.to });
		}
		if (effect.kind === 'teleport') target = await this.nextRoomOnFloor(target);

		const entered = await this.enterRoom(target, seq ? null : room.id);
		if (!entered) return;
		this.applyEffect(effect);
		if (raw) emit('museum:door:effect', { plaque: door.plaque, effect: raw, durationS: durationOf(effect) });
		const label = labelOf(effect);
		if (label) this.hud.toast(seq ? `Séquence ${seq.plaques.join(' → ')} · ${label}` : label, 2500);
	}

	private applyEffect(e: Effect): void {
		switch (e.kind) {
			case 'points':
				this.addPoints(e.n);
				break;
			case 'time':
				if (this.run.chrono) this.run.countdownMs += e.s * 1000;
				break;
			case 'sound':
				playEffectSound(e.id);
				break;
			case 'invertControls':
			case 'invertPoints':
			case 'speed':
			case 'fog':
			case 'weapon':
				this.effects.start(e, this.run.elapsedMs);
				this.updateFog();
				break;
			default:
				break;
		}
	}

	/** teleport: the room after `id` in its floor's list (SPEC 6). */
	private async nextRoomOnFloor(id: string): Promise<string> {
		const [f, n] = splitRoomId(id);
		const floor = this.museum.floors.find((fl) => String(fl.id) === f);
		if (floor?.rooms.length) {
			const i = floor.rooms.indexOf(id);
			return floor.rooms[(i + 1) % floor.rooms.length];
		}
		// Hidden floors are not in /api/museum: try the next number, else the first room.
		const next = `${f}:${Number(n) + 1}`;
		return (await loadRoom(next)) ? next : `${f}:1`;
	}

	private addPoints(n: number): void {
		if (!this.run.chrono) return;
		// invertPoints: every gain becomes a loss.
		this.run.score += n > 0 && this.effects.has('invertPoints') ? -n : n;
	}

	// ------------------------------------------------- exhibits and stairs

	private async interact(): Promise<void> {
		const room = this.room!;
		const ch = this.view!.at(this.player.tileX, this.player.tileY) ?? '';
		if (isExhibit(ch)) {
			const exhibit = room.exhibits?.[ch];
			if (!exhibit) return;
			this.hud.showExhibit(exhibit);
			const key = `${room.id}/${ch}`;
			if (!this.run.exhibitsOpened.has(key)) {
				this.run.exhibitsOpened.add(key);
				this.addPoints(POINTS.exhibit);
			}
			emit('museum:exhibit:open', { roomId: room.id, key: ch });
		} else if (isStairs(ch)) {
			const to = ch === STAIRS_UP ? room.stairs?.up : room.stairs?.down;
			if (to) await this.enterRoom(to, room.id);
			else this.hud.toast('L’escalier est condamné.');
		}
	}

	// -------------------------------------------------------------- shooting

	/** Space: a shot in the direction the player faces (cooldown 0.4 s). */
	private shoot(): void {
		const now = this.run.elapsedMs;
		if (now - this.lastShotMs < SHOT_COOLDOWN_MS) return;
		this.lastShotMs = now;
		const view = this.view!;
		let dir = DIRS[this.player.facing];
		let x = this.player.tileX;
		let y = this.player.tileY;
		let bounced = false;
		const path = [view.center(x, y)];
		let hit: { x: number; y: number; breakable: boolean } | null = null;
		for (let i = 0; i < 80; i++) {
			const nx = x + dir.x;
			const ny = y + dir.y;
			const ch = view.at(nx, ny);
			if (ch === BREAKABLE || ch === WALL || ch === undefined || ch === ' ') {
				if (ch === WALL && this.effects.weapon === 'bounce' && !bounced) {
					bounced = true;
					dir = { x: -dir.x, y: -dir.y };
					path.push(view.center(x, y));
					continue;
				}
				if (ch !== undefined) hit = { x: nx, y: ny, breakable: ch === BREAKABLE };
				break;
			}
			if (isDoor(ch) || isStairs(ch) || ch === EXIT) break; // doors stop shots
			x = nx;
			y = ny;
		}
		const end = hit ? view.center(hit.x, hit.y).sub(view.center(x, y)).scale(0.5).add(view.center(x, y)) : view.center(x, y);
		path.push(end);
		this.fireBullet(path, () => hit && this.onHit(hit, dir));
	}

	private fireBullet(path: ex.Vector[], onEnd: () => void): void {
		const bullet = new ex.Actor({ pos: path[0], radius: 7, color: ex.Color.fromHex('#ffe36b'), z: 3 });
		this.add(bullet);
		// Actions run one after the other: the bullet follows the path, bounces included.
		for (let i = 1; i < path.length; i++) {
			const ms = Math.max(20, (path[i].distance(path[i - 1]) / TILE) * BULLET_MS);
			bullet.actions.moveTo({ pos: path[i], duration: ms });
		}
		bullet.actions.callMethod(() => {
			bullet.kill();
			onEnd();
		});
	}

	private onHit(hit: { x: number; y: number; breakable: boolean }, dir: { x: number; y: number }): void {
		const view = this.view!;
		const page = this.toPage(view.center(hit.x, hit.y));
		emit('museum:wall:shot', { breakable: hit.breakable, x: hit.x, y: hit.y, screenX: page.x, screenY: page.y });
		if (hit.breakable) {
			this.breakAt(hit.x, hit.y);
			// weapon:wide breaks 2 tiles: the next one in line too, if it is breakable.
			if (this.effects.weapon === 'wide' && view.at(hit.x + dir.x, hit.y + dir.y) === BREAKABLE) this.breakAt(hit.x + dir.x, hit.y + dir.y);
		} else {
			Resources.ClankSound.play({ volume: 0.4 }).catch(() => undefined);
			if (this.run.chrono) {
				this.run.countdownMs -= WALL_PENALTY_S * 1000;
				this.hud.toast(`Mur porteur : −${WALL_PENALTY_S} s`, 1500);
			}
		}
	}

	/** World position -> page pixels (clientX/clientY), for the mascot's moveTo. */
	private toPage(world: ex.Vector): { x: number; y: number } {
		const screen = this.engine.screen.worldToScreenCoordinates(world); // resolution pixels
		const rect = this.engine.canvas.getBoundingClientRect();
		const { width, height } = this.engine.screen.resolution;
		return {
			x: Math.round(rect.left + (screen.x * rect.width) / width),
			y: Math.round(rect.top + (screen.y * rect.height) / height)
		};
	}

	private breakAt(x: number, y: number): void {
		const view = this.view!;
		view.breakWall(x, y);
		this.broken.get(this.room!.id)?.add(`${x},${y}`);
		this.addPoints(POINTS.breakable);
		Resources.DigSound.play({ volume: 0.5 }).catch(() => undefined);
	}

	// ---------------------------------------------------------- hammer (A5)

	/** museum:mascot:hammer: outline the breakable walls for 3 s, except the secret ones. */
	private hammer(): void {
		const view = this.view;
		const room = this.room;
		if (!view || !room) return;
		const secret = new Set((room.secretWalls ?? []).map(([x, y]) => `${x},${y}`));
		const walls = view.find((ch) => ch === BREAKABLE);
		const shown = walls.filter(({ x, y }) => !secret.has(`${x},${y}`));
		view.highlight(shown, 3000);
		emit('museum:mascot:hammer:result', { shown: shown.length, hidden: walls.length - shown.length });
	}

	// ------------------------------------------------------------------ end

	private timeout(): void {
		if (this.run.ended) return;
		this.run.ended = true;
		this.run.countdownMs = 0;
		// A6: the elevator display shows -1 for a second as the memory goes.
		this.a6UntilMs = this.run.elapsedMs + 1000;
		this.updateFloorDisplay();
		this.hud.setTimer(0);
		this.glitch.pulse(3);
		setTimeout(() => void this.finish('timeout', true), 1000);
	}

	private async finish(reason: 'exit' | 'timeout', already = false): Promise<void> {
		if (this.run.ended && !already) return;
		this.run.ended = true;
		const run = this.run;
		if (reason === 'exit') this.addPoints(POINTS.perSecondLeft * run.secondsLeft);
		emit('museum:game:end', { reason, score: Math.round(run.score) });
		const rank = run.chrono ? await postScore(run) : null;
		this.hud.destroy();
		endScreen({
			reason,
			chrono: run.chrono,
			score: run.score,
			timeMs: run.elapsedMs,
			doors: run.doors,
			foundArchive: run.foundArchive,
			rank
		});
	}
}
