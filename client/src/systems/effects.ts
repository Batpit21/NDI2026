// Door effects (SPEC 6): parsing, the deterministic rotation, and the timed
// effects running on the player.

export interface DoorData {
	plaque: number;
	to: string;
	effects?: string[];
	rotateEvery?: number;
}

export type Effect =
	| { kind: 'points'; n: number }
	| { kind: 'invertControls'; s: number }
	| { kind: 'invertPoints'; s: number }
	| { kind: 'time'; s: number }
	| { kind: 'teleport' }
	| { kind: 'speed'; factor: number; s: number }
	| { kind: 'fog'; s: number }
	| { kind: 'sound'; id: string }
	| { kind: 'weapon'; mode: 'bounce' | 'wide' }
	| { kind: 'none' };

/** How long a weapon effect lasts (the spec gives no duration). */
export const WEAPON_S = 30;

/**
 * The effect a door applies now: effects[floor(t / rotateEvery) % length],
 * t = seconds played. Deterministic on purpose (SPEC 5.1).
 */
export function currentEffect(door: DoorData, elapsedS: number): string {
	const list = door.effects ?? [];
	if (!list.length) return '';
	const every = Math.max(1, door.rotateEvery ?? 45);
	return list[Math.floor(elapsedS / every) % list.length];
}

export function parseEffect(raw: string): Effect {
	const [name, a, b] = raw.split(':');
	const num = (v: string | undefined) => Number(v);
	switch (name) {
		case 'points':
			return { kind: 'points', n: num(a) || 0 };
		case 'invertControls':
			return { kind: 'invertControls', s: num(a) || 0 };
		case 'invertPoints':
			return { kind: 'invertPoints', s: num(a) || 0 };
		case 'time':
			return { kind: 'time', s: num(a) || 0 };
		case 'teleport':
			return { kind: 'teleport' };
		case 'speed':
			return { kind: 'speed', factor: num(a) || 1, s: num(b) || 0 };
		case 'fog':
			return { kind: 'fog', s: num(a) || 0 };
		case 'sound':
			return { kind: 'sound', id: a ?? '' };
		case 'weapon':
			return a === 'bounce' || a === 'wide' ? { kind: 'weapon', mode: a } : { kind: 'none' };
		default:
			return { kind: 'none' };
	}
}

/** Duration announced with museum:door:effect (0 = instant). */
export function durationOf(e: Effect): number {
	switch (e.kind) {
		case 'invertControls':
		case 'invertPoints':
		case 'speed':
		case 'fog':
			return e.s;
		case 'weapon':
			return WEAPON_S;
		default:
			return 0;
	}
}

/** Short French label for the HUD. */
export function labelOf(e: Effect): string {
	switch (e.kind) {
		case 'points':
			return `${e.n >= 0 ? '+' : ''}${e.n} points`;
		case 'invertControls':
			return 'Commandes inversées';
		case 'invertPoints':
			return 'Points inversés';
		case 'time':
			return `${e.s >= 0 ? '+' : ''}${e.s} s de mémoire`;
		case 'teleport':
			return 'Téléportation';
		case 'speed':
			return `Vitesse ×${e.factor}`;
		case 'fog':
			return 'Brouillard';
		case 'sound':
			return 'Un son étrange';
		case 'weapon':
			return e.mode === 'bounce' ? 'Tirs rebondissants' : 'Tirs larges';
		case 'none':
			return '';
	}
}

type Timed = 'invertControls' | 'invertPoints' | 'speed' | 'fog' | 'weapon';

/** Effects that last a while, measured on the run's play time. */
export class ActiveEffects {
	private until = new Map<Timed, { endMs: number; label: string }>();
	speedFactor = 1;
	weapon: 'normal' | 'bounce' | 'wide' = 'normal';

	start(e: Effect, nowMs: number): void {
		const d = durationOf(e) * 1000;
		if (!d) return;
		if (e.kind === 'speed') this.speedFactor = e.factor;
		if (e.kind === 'weapon') this.weapon = e.mode;
		if (e.kind === 'invertControls' || e.kind === 'invertPoints' || e.kind === 'speed' || e.kind === 'fog' || e.kind === 'weapon') {
			this.until.set(e.kind, { endMs: nowMs + d, label: labelOf(e) });
		}
	}

	has(kind: Timed): boolean {
		return this.until.has(kind);
	}

	/** Drops the effects that are over. */
	update(nowMs: number): void {
		for (const [kind, { endMs }] of this.until) {
			if (endMs > nowMs) continue;
			this.until.delete(kind);
			if (kind === 'speed') this.speedFactor = 1;
			if (kind === 'weapon') this.weapon = 'normal';
		}
	}

	/** For the HUD: label and seconds left of each running effect. */
	list(nowMs: number): Array<{ label: string; secondsLeft: number }> {
		return [...this.until.values()].map(({ endMs, label }) => ({
			label,
			secondsLeft: Math.max(0, Math.ceil((endMs - nowMs) / 1000))
		}));
	}
}
