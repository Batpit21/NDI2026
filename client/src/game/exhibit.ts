import * as ex from "excalibur";
import { RawLevel } from "./rawlevel";

export class Exhibit {
    static visible: boolean = false;
    static title: string = "";
    static year: string = "";
    static desc: string = "";
    static fact: string = "";

    private static label: ex.Label | null = null;

    static setLabel(label: ex.Label): void {
        Exhibit.label = label;
        Exhibit.refresh();
    }

    static setExhibit(level: number, room:number, exhibit: string){
        //{title: string, year: number, text: string, fact: string}
        const exhibitText = RawLevel.getRawExhibit(level, room, exhibit);

        Exhibit.title = exhibitText.title;
        Exhibit.year = String(exhibitText.year);
        Exhibit.desc = exhibitText.text;
        Exhibit.fact = exhibitText.fact;
        Exhibit.visible = true;
        Exhibit.refresh();
    }

    static hide(): void {
        Exhibit.visible = false;
        Exhibit.refresh();
    }

    private static refresh(): void {
        if (!Exhibit.label) return;
        Exhibit.label.graphics.isVisible = Exhibit.visible;
        if (Exhibit.visible) {
            Exhibit.label.text = `${Exhibit.title} (${Exhibit.year})\n${Exhibit.desc}\n${Exhibit.fact}`;
        }
    }
}