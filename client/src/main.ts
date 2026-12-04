import * as ex from 'excalibur';
import { Level } from './game/level';
import { Resources } from './game/resources';
import { Mascot } from './mascot/mascot';

export const mascot = Mascot.getInstance();
mascot.messageOpen('bienvenue');

const engine = new ex.Engine({
	width: 600,
	height: 400,
	displayMode: ex.DisplayMode.FitScreenAndFill,
	pixelArt: true,
	pixelRatio: 2
});

engine.addScene('main', new Level());

const loader = new ex.Loader(Object.values(Resources));

engine.start(loader).then(() => engine.goToScene('main'));
