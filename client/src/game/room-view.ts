// Draws one room from its ASCII grid (SPEC 5.2): the same grid curl shows.
// Layers: base (floor and walls), items (doors, stairs, exit, exhibits),
// highlight (hammer scent), fog (vision). Broken walls stay broken for the run.
import * as ex from 'excalibur';
import type { Room } from './api';
import { Resources } from './resources';
import { BREAKABLE, EXIT, STAIRS_DOWN, STAIRS_UP, WALL, isDoor, isExhibit } from './legend';

export const TILE = 64;

/** A 64x64 graphic drawn with the 2D canvas API. */
function drawn(draw: (c: CanvasRenderingContext2D) => void): ex.Canvas {
	return new ex.Canvas({ width: TILE, height: TILE, cache: true, draw });
}

function label(c: CanvasRenderingContext2D, text: string, color: string, size = 30): void {
	c.font = `bold ${size}px monospace`;
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.fillStyle = color;
	c.fillText(text, TILE / 2, TILE / 2 + 2);
}

/** Graphics shared by every room (created once the images are loaded). */
export class Tiles {
	readonly floor = Resources.FloorImage.toSprite();
	readonly wall = Resources.WallImage.toSprite();
	/** A breakable wall looks like a wall, with a small crack (SPEC 5.2). */
	readonly crack = drawn((c) => {
		c.strokeStyle = 'rgba(20, 10, 10, 0.85)';
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(38, 8);
		c.lineTo(31, 22);
		c.lineTo(37, 30);
		c.lineTo(29, 44);
		c.stroke();
	});
	private doors = new Map<string, ex.Canvas>();
	readonly up = drawn((c) => {
		c.fillStyle = '#1d5c3a';
		c.fillRect(6, 6, 52, 52);
		label(c, '▲', '#6dff9a');
	});
	readonly down = drawn((c) => {
		c.fillStyle = '#1d5c3a';
		c.fillRect(6, 6, 52, 52);
		label(c, '▼', '#6dff9a');
	});
	readonly exit = drawn((c) => {
		c.fillStyle = '#5c4b00';
		c.fillRect(4, 4, 56, 56);
		label(c, '★', '#fff36b', 36);
	});
	readonly coin: ex.Animation;
	readonly fog = drawn((c) => {
		c.fillStyle = '#05070c';
		c.fillRect(0, 0, TILE, TILE);
	});
	readonly highlight = drawn((c) => {
		c.strokeStyle = '#ffcc4d';
		c.lineWidth = 4;
		c.strokeRect(3, 3, TILE - 6, TILE - 6);
		c.fillStyle = 'rgba(255, 204, 77, 0.25)';
		c.fillRect(3, 3, TILE - 6, TILE - 6);
	});

	constructor() {
		// The coin strip: 6 frames of 32x32, looped, scaled to the 64px tiles.
		const sheet = ex.SpriteSheet.fromImageSource({
			image: Resources.EventImage,
			grid: { spriteWidth: 32, spriteHeight: 32, rows: 1, columns: 6 }
		});
		this.coin = ex.Animation.fromSpriteSheet(sheet, [0, 1, 2, 3, 4, 5], 120, ex.AnimationStrategy.Loop);
		this.coin.scale = ex.vec(2, 2);
	}

	/** A door with its plaque number. All doors look alike, whatever their effect. */
	door(plaque: string): ex.Canvas {
		let g = this.doors.get(plaque);
		if (!g) {
			g = drawn((c) => {
				c.fillStyle = '#0b4f5c';
				c.fillRect(4, 2, 56, 60);
				c.strokeStyle = '#3ff0ff';
				c.lineWidth = 3;
				c.strokeRect(5, 3, 54, 58);
				label(c, plaque, '#e8fdff');
			});
			this.doors.set(plaque, g);
		}
		return g;
	}
}

export class RoomView {
	readonly cols: number;
	readonly rows: number;
	/** The grid, mutable: a broken wall becomes floor. */
	readonly grid: string[][];
	private base: ex.TileMap;
	private items: ex.TileMap;
	private glow: ex.TileMap;
	private fogMap: ex.TileMap;

	constructor(
		private scene: ex.Scene,
		private tiles: Tiles,
		readonly room: Room,
		broken: Set<string>
	) {
		this.grid = room.grid.map((r) => [...r]);
		this.rows = this.grid.length;
		this.cols = Math.max(...this.grid.map((r) => r.length));
		for (const key of broken) {
			const [x, y] = key.split(',').map(Number);
			if (this.grid[y]?.[x] === BREAKABLE) this.grid[y][x] = '.';
		}
		const map = (name: string, z: number) => {
			const m = new ex.TileMap({ name, pos: ex.vec(0, 0), rows: this.rows, columns: this.cols, tileWidth: TILE, tileHeight: TILE });
			m.z = z;
			scene.add(m);
			return m;
		};
		this.base = map('base', 0);
		this.items = map('items', 1);
		this.glow = map('highlight', 3);
		this.fogMap = map('fog', 4);
		for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) this.paint(x, y);
	}

	at(x: number, y: number): string | undefined {
		return this.grid[y]?.[x];
	}

	/** World position of the centre of a tile. */
	center(x: number, y: number): ex.Vector {
		return ex.vec(x * TILE + TILE / 2, y * TILE + TILE / 2);
	}

	/** Size of the room in world pixels. */
	get size(): ex.Vector {
		return ex.vec(this.cols * TILE, this.rows * TILE);
	}

	/** Every tile holding `ch`. */
	find(pred: (ch: string, x: number, y: number) => boolean): Array<{ x: number; y: number }> {
		const out: Array<{ x: number; y: number }> = [];
		this.grid.forEach((row, y) => row.forEach((ch, x) => pred(ch, x, y) && out.push({ x, y })));
		return out;
	}

	private paint(x: number, y: number): void {
		const ch = this.grid[y]?.[x] ?? ' ';
		const base = this.base.getTile(x, y);
		const item = this.items.getTile(x, y);
		if (!base || !item) return;
		base.clearGraphics();
		item.clearGraphics();
		if (ch === WALL || ch === ' ') base.addGraphic(this.tiles.wall);
		else if (ch === BREAKABLE) {
			base.addGraphic(this.tiles.wall);
			item.addGraphic(this.tiles.crack);
		} else {
			base.addGraphic(this.tiles.floor);
			if (isDoor(ch)) item.addGraphic(this.tiles.door(ch));
			else if (ch === STAIRS_UP) item.addGraphic(this.tiles.up);
			else if (ch === STAIRS_DOWN) item.addGraphic(this.tiles.down);
			else if (ch === EXIT) item.addGraphic(this.tiles.exit);
			else if (isExhibit(ch)) item.addGraphic(this.tiles.coin);
		}
	}

	/** A shot broke this wall: it becomes floor. */
	breakWall(x: number, y: number): void {
		if (this.grid[y]?.[x] !== BREAKABLE) return;
		this.grid[y][x] = '.';
		this.paint(x, y);
	}

	/** Hammer scent: outline these tiles for `ms`. */
	highlight(cells: Array<{ x: number; y: number }>, ms: number): void {
		for (const { x, y } of cells) this.glow.getTile(x, y)?.addGraphic(this.tiles.highlight);
		setTimeout(() => {
			for (const t of this.glow.tiles) t.clearGraphics();
		}, ms);
	}

	/** Fog of war: only tiles within `radius` of `around` are visible (null = no fog). */
	setFog(around: { x: number; y: number } | null, radius: number): void {
		for (const t of this.fogMap.tiles) {
			const hidden = around !== null && (t.x - around.x) ** 2 + (t.y - around.y) ** 2 > radius * radius;
			const has = t.getGraphics().length > 0;
			if (hidden && !has) t.addGraphic(this.tiles.fog);
			else if (!hidden && has) t.clearGraphics();
		}
	}

	destroy(): void {
		for (const m of [this.base, this.items, this.glow, this.fogMap]) this.scene.remove(m);
	}
}
