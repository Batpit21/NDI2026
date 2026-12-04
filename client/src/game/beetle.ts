import * as ex from 'excalibur';
import { Resources } from './resources';
import { DirtGrid } from './dirt-grid';
import { Vector } from 'excalibur';
import { RawLevel } from './rawlevel';
import { Exhibit } from './exhibit';

/** Rows of AH-People2.png, one per direction the character faces. */
const FACING_ROW = { down: 0, left: 1, right: 2, up: 3 } as const;
type Facing = keyof typeof FACING_ROW;

function facingOf(direction: Vector): Facing {
    if (direction.x < 0) return 'left';
    if (direction.x > 0) return 'right';
    return direction.y < 0 ? 'up' : 'down';
}

/** The player character (kept as Beetle, the name the rest of the game uses). */
export class Beetle extends ex.Actor {
    /** Walking animation for each direction. */
    walk!: Record<Facing, ex.Animation>;
    /** Standing still: the middle frame of each direction. */
    idle!: Record<Facing, ex.Sprite>;
    facing: Facing = 'down';
    dir: ex.Vector = Vector.Right;
    moving: boolean = false;

    constructor(public tileX: number, public tileY: number, private grid: DirtGrid) {
        const startTile = grid.background.getTile(tileX, tileY);
        if (!startTile) {
            throw new Error(`Beetle start tile (${tileX}, ${tileY}) is outside the grid`);
        }
        const worldPosFromTile = startTile.pos;
        super({
            name: 'Beetle',
            pos: worldPosFromTile.add(ex.vec(32, 32)) // shift half a tile from the top left
        });
        grid.digTile(tileX, tileY);
    }

    onInitialize(engine: ex.Engine) {
        const sheet = ex.SpriteSheet.fromImageSource({
            image: Resources.PlayerImage,
            grid: {
                spriteWidth: 64,
                spriteHeight: 64,
                rows: 4,
                columns: 3,
            },
        });

        const facings = Object.keys(FACING_ROW) as Facing[];
        this.walk = Object.fromEntries(facings.map((f) => {
            const row = FACING_ROW[f];
            return [f, ex.Animation.fromSpriteSheet(sheet, [row * 3, row * 3 + 1, row * 3 + 2], 120, ex.AnimationStrategy.PingPong)];
        })) as Record<Facing, ex.Animation>;
        this.idle = Object.fromEntries(facings.map((f) => [f, sheet.getSprite(1, FACING_ROW[f])])) as Record<Facing, ex.Sprite>;
        this.graphics.use(this.idle[this.facing]);

        engine.input.keyboard.on("hold", (evt) => {
            let dir = Vector.Down;
            switch (evt.key) {
                case ex.Keys.A:
                case ex.Keys.Left:
                    dir = Vector.Left;
                    break;
                case ex.Keys.D:
                case ex.Keys.Right:
                    dir = Vector.Right;
                    break;
                case ex.Keys.S:
                case ex.Keys.Down:
                    dir = Vector.Down;
                    break;
                case ex.Keys.W:
                case ex.Keys.Up:
                    dir = Vector.Up;
                    break;
                default:
                    return;
            }
            this.dir = dir;
            this.moveInDirection(dir);
        });

        
    }

    /**
     * Direction is one of four values for down: (0, 1), left: (1, 0), up: (0, -1), or right: (-1, 0)
     * @param direction 
     */
    moveInDirection(direction: Vector) {
        const newTileCoord = direction.add(ex.vec(this.tileX, this.tileY));
        const futureTile = this.grid.foreground.getTile(newTileCoord.x, newTileCoord.y);

        // If the tile is off grid don't move
        if (futureTile) {
            if (!this.moving) {
                this.moving = true;
            } else {
                return;
            }
            Resources.DigSound.play();
            this.grid.digTile(futureTile.x, futureTile.y);
            // Tile x,y are the tile coordinates
            this.tileX = futureTile.x;
            this.tileY = futureTile.y;

            // Face the way we go and walk there, then stand still.
            this.facing = facingOf(direction);
            this.graphics.use(this.walk[this.facing]);
            this.actions.moveTo({
                // Tile pos is the world pixel position of the tile
                pos: futureTile.pos.add(ex.vec(32, 32)),
                duration: 500,
                easing: ex.easeInOutCubic
            }).callMethod(() => {
                this.moving = false;
                this.graphics.use(this.idle[this.facing]);
            });
        } else {
            if (!Resources.ClankSound.isPlaying && !this.moving) {
                Resources.ClankSound.play();
            }
        }
    }

    onPostUpdate(engine: ex.Engine, elapsed: number): void {
        // Called at each update: give onPositionUpdate the tile the beetle currently stands on
        // (tileX/tileY are already the new tile as soon as a move starts)
        const currentTile = this.grid.foreground.getTile(this.tileX, this.tileY);
        if (currentTile) this.onPositionUpdate(currentTile);
    }

    onPositionUpdate(currentTile:ex.Tile){
        // When pos is updated, we check for things to activate
        if (currentTile.data.get('isEvent')){ // if Tile is object
            Exhibit.setExhibit(DirtGrid.level, DirtGrid.room, currentTile.data.get("symbol"))
        } else {
            Exhibit.hide();
        }
    }
}