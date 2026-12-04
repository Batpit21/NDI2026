// The player: the AH-People2 character, moving tile by tile.
import * as ex from 'excalibur';
import { Resources } from './resources';
import { TILE } from './room-view';

/** Rows of AH-People2.png, one per direction the character faces. */
const FACING_ROW = { down: 0, left: 1, right: 2, up: 3 } as const;
export type Facing = keyof typeof FACING_ROW;

export const DIRS: Record<Facing, { x: number; y: number }> = {
	up: { x: 0, y: -1 },
	down: { x: 0, y: 1 },
	left: { x: -1, y: 0 },
	right: { x: 1, y: 0 }
};

export const OPPOSITE: Record<Facing, Facing> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Time to walk one tile at normal speed. */
export const STEP_MS = 170;

export class Player extends ex.Actor {
	tileX = 0;
	tileY = 0;
	facing: Facing = 'down';
	moving = false;
	private walk!: Record<Facing, ex.Animation>;
	private idle!: Record<Facing, ex.Sprite>;

	constructor() {
		super({ name: 'player', z: 2 });
	}

	onInitialize(): void {
		const sheet = ex.SpriteSheet.fromImageSource({
			image: Resources.PlayerImage,
			grid: { spriteWidth: 64, spriteHeight: 64, rows: 4, columns: 3 }
		});
		const facings = Object.keys(FACING_ROW) as Facing[];
		this.walk = Object.fromEntries(
			facings.map((f) => {
				const r = FACING_ROW[f] * 3;
				return [f, ex.Animation.fromSpriteSheet(sheet, [r, r + 1, r + 2], 110, ex.AnimationStrategy.PingPong)];
			})
		) as Record<Facing, ex.Animation>;
		this.idle = Object.fromEntries(facings.map((f) => [f, sheet.getSprite(1, FACING_ROW[f])])) as Record<Facing, ex.Sprite>;
		this.graphics.use(this.idle[this.facing]);
	}

	/** Puts the player on a tile at once (room change). */
	placeAt(x: number, y: number, facing: Facing = this.facing): void {
		this.actions.clearActions();
		this.moving = false;
		this.tileX = x;
		this.tileY = y;
		this.facing = facing;
		this.pos = ex.vec(x * TILE + TILE / 2, y * TILE + TILE / 2);
		if (this.idle) this.graphics.use(this.idle[facing]);
	}

	/** Turns without moving (bumping into a wall, shooting). */
	face(facing: Facing): void {
		this.facing = facing;
		if (!this.moving && this.idle) this.graphics.use(this.idle[facing]);
	}

	/** Walks one tile; `onArrive` runs once the player stands on it. */
	step(facing: Facing, speed: number, onArrive: () => void): void {
		const d = DIRS[facing];
		this.facing = facing;
		this.moving = true;
		this.tileX += d.x;
		this.tileY += d.y;
		this.graphics.use(this.walk[facing]);
		this.actions
			.moveTo({ pos: ex.vec(this.tileX * TILE + TILE / 2, this.tileY * TILE + TILE / 2), duration: STEP_MS / speed })
			.callMethod(() => {
				this.moving = false;
				this.graphics.use(this.idle[this.facing]);
				onArrive();
			});
	}
}
