import * as ex from 'excalibur';
import { Level } from './level';
import { Resources } from './resources';
import { Sprite } from 'excalibur';
import { RawLevel } from './rawlevel';

export class DirtGrid {
    public foreground!: ex.TileMap;
    public background!: ex.TileMap;
    public static level:number;
    public static room:number;

    constructor(level: Level) {
        //Import des sprites
        const backgroundDirt = Resources.DirtBackgroundImage.toSprite();
        const wallSprite = Resources.DirtForegroundImage.toSprite();
        // Exhibits: a spinning coin. coin.png is a strip of 6 frames of 32x32: cut it
        // into a sprite sheet and loop through the frames. A tile has no `graphics`
        // (only actors do): the animation goes through tile.addGraphic, and the
        // TileMap ticks it while drawing. One shared animation: every coin spins in step.
        const coinSheet = ex.SpriteSheet.fromImageSource({
            image: Resources.EventImage,
            grid: { spriteWidth: 32, spriteHeight: 32, rows: 1, columns: 6 }
        });
        const eventAnimation = ex.Animation.fromSpriteSheet(coinSheet, [0, 1, 2, 3, 4, 5], 120, ex.AnimationStrategy.Loop);
        eventAnimation.scale = ex.vec(2, 2); // 32px frames on 64px tiles

        const playerSprite = Resources.DirtForegroundImage.toSprite();
        const cleSprite = Resources.DirtForegroundImage.toSprite();
        const stairSprite = Resources.DirtForegroundImage.toSprite();
        //Le dico de graff
        DirtGrid.level = 0;
        DirtGrid.room = 1;
        const dico: { [username: string]: string } = RawLevel.getRawLevel(DirtGrid.level, DirtGrid.room);
        //Les variables de symbole
        const symboleMur = "#";
        const symboleEvent = /[a-uw-z]/;
        const symboleCle = /^[1-9]$/;
        const symboleEtage = /[v^]/;
        // import et parse les tiles spécifique du level voulu de museum.json

        this.foreground = new ex.TileMap({
            name: 'foreground',
            pos: ex.vec(0, 0),
            rows: 28,
            columns: 28,
            tileWidth: 64,
            tileHeight: 64
        });
        this.foreground.z = 0;

        //"x,y": "#"
        // dans le for : on récupère le x et y de la tile courante
        // on la compare au dico des murs
        // si c'est dedans, on fout la texture
        for (let tile of this.foreground.tiles) {
            let key = tile.x + "," + tile.y;
            if(key in dico){
                tile.data.set("symbol", dico[key]);
                tile.data.set("isEvent", false);
                if(symboleEvent.test(dico[key])) {
                    tile.addGraphic(eventAnimation);
                    tile.data.set("isEvent", true);
                }
                else if(symboleCle.test(dico[key])){
                    tile.addGraphic(cleSprite);
                }
                else if(dico[key] === symboleMur){
                    tile.addGraphic(wallSprite);
                }
                else if(symboleEtage.test(dico[key])){
                    tile.addGraphic(stairSprite);
                }
                else tile.addGraphic(playerSprite);
            }
        }

        this.background = new ex.TileMap({
            name: 'background',
            pos: ex.vec(0, 0),
            rows: 11,
            columns: 27,
            tileWidth: 64,
            tileHeight: 64
        });
        this.background.z = -1;
        for (let tile of this.background.tiles) {
            tile.addGraphic(backgroundDirt);
        }

        level.add(this.background);
        level.add(this.foreground);
    }

    digTile(tileX: number, tileY: number) {
        this.foreground.getTile(tileX, tileY)?.clearGraphics();
    }
}