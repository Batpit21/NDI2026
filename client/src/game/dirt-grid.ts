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
        const eventSprite = Resources.DirtForegroundImage.toSprite();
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
            let sprite:Sprite = playerSprite;
            if(key in dico){
                tile.data.set("symbol", dico[key]);
                tile.data.set("isEvent", false);
                if(symboleEvent.test(dico[key])) {
                    sprite = eventSprite;
                    tile.data.set("isEvent", true);
                }
                else if(symboleCle.test(dico[key])){
                    sprite = cleSprite;
                }
                else if(dico[key] === symboleMur){
                    sprite = wallSprite;
                }
                else if(symboleEtage.test(dico[key])){
                    sprite = stairSprite;
                }
                tile.addGraphic(sprite);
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