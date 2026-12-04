import * as dataJSON from '../../../server/data/museum.json';

interface Room {
  grid: string[];
  // titre, doors, exhibits... si tu en as besoin ailleurs
}

const rooms = dataJSON.rooms as Record<string, Room>;

export class RawLevel {
    
    // méthode statique : les infos nécessaires à déterminer quel niveau on veut
    // il va chercher dans museum.json le grid ascii correspondant
    // il le fout dans une propriété texte
    // renvoie le texte directement
    static getRawLevel(level:number, room:number): any{

        const dico: {[username: string]: string} = {};

        var grid:string[] = rooms[`${level}:${room}`].grid;
        for (let y = 0; y < grid.length; y++) {
            for (let x = 0; x < grid[y].length; x++){
                if (grid[y][x] != '.'){
                    dico[x+','+y] = grid[y][x];
                }
            }
        }
        return dico;
    }
}