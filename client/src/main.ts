import * as ex from 'excalibur';
import { Level } from './game/level';
import { Resources } from './game/resources';
import { Mascot } from './mascot/mascot';
import { Exhibit } from './game/exhibit';

export const mascot = new Mascot();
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
			pos: ex.vec(16, 16),
			anchor: ex.vec(0, 0),
			coordPlane: ex.CoordPlane.Screen,
			maxWidth: 568,
			font: new ex.Font({
				family: 'impact',
				size: 24,
				unit: ex.FontUnit.Px
			})
			
		});

label.z = 2;
level.add(label);
Exhibit.setLabel(label);

const loader = new ex.Loader(Object.values(Resources));

engine.start(loader).then(() => engine.goToScene('main'));
