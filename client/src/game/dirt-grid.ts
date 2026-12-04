import * as ex from 'excalibur';
import { Level } from './level';
import { Resources } from './resources';
import { Sprite } from 'excalibur';
import { RawLevel } from './rawlevel';

export class DirtGrid {
    public foreground!: ex.TileMap;
    public background!: ex.TileMap;
    constructor(level: Level) {
        //Import des sprites
        const backgroundDirt = Resources.DirtBackgroundImage.toSprite();
        const wallSprite = Resources.DirtForegroundImage.toSprite();
        const eventSprite = Resources.DirtForegroundImage.toSprite();
        const playerSprite = Resources.DirtForegroundImage.toSprite();
        const keySprite = Resources.DirtForegroundImage.toSprite();
        //Le dico de graff
        const dico: { [username: string]: string } = RawLevel.getRawLevel(0, 1);
        //Les variables de symbole
        const symbolePlayer = "@";
        const symboleMur = "#";
        const symboleEvent = /[a-z]/;
        const symboleCle = /[1-9]/;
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
            let sprite:Sprite;
            if(key in dico){
                switch (dico[key]) {
                    case symboleMur:
                        sprite = wallSprite;
                        break;
                    case symboleEvent.toString():
                        sprite = eventSprite;
                        break;
                    case symbolePlayer:
                        sprite = playerSprite;
                        break;
                    case symboleCle.toString():
                        sprite = keySprite;
                        break;
                    default:
                        sprite = backgroundDirt;
                }
                tile.addGraphic(sprite);
            }
        }

        this.background = new ex.TileMap({
            name: 'background',
            pos: ex.vec(0, 0),
            rows: 10,
            columns: 10,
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