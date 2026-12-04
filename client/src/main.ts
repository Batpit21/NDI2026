import * as ex from 'excalibur';
import { Level } from './game/level';
import { Resources } from './game/resources';
import { Mascot } from './mascot/mascot';
import { Exhibit } from './game/exhibit';

export const mascot = Mascot.getInstance();
mascot.messageOpen('bienvenue');

const engine = new ex.Engine({
	width: 600,
	height: 400,
	displayMode: ex.DisplayMode.FitScreenAndFill,
	pixelArt: true,
	pixelRatio: 2
});

const level = new Level();
engine.addScene('main', level);

// coordPlane Screen => drawn in screen space, fixed on screen whatever the camera does
const label = new ex.Label({
			text: '',
			pos: ex.vec(300, 270), // bottom center of the 600x400 screen, 24px margin
			anchor: ex.vec(0.5, 1), // centered horizontally, bottom-aligned: text grows upward
			coordPlane: ex.CoordPlane.Screen,
			maxWidth: 568,
			color: ex.Color.White,
			font: new ex.Font({
				family: 'impact',
				size: 16,
				unit: ex.FontUnit.Px,
				textAlign: ex.TextAlign.Center // center each wrapped line within the label box
			})
			
		});

label.z = 2;
level.add(label);
Exhibit.setLabel(label);

const loader = new ex.Loader(Object.values(Resources));

engine.start(loader).then(() => engine.goToScene('main'));
