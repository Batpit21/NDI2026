import * as ex from 'excalibur';
import { Mascot } from './mascot/mascot';
import { Resources } from './game/resources';
import { loadMuseum } from './game/api';
import { Hud } from './game/hud';
import { startScreen } from './game/screens';
import { GameScene } from './game/game-scene';
import { Run } from './systems/state';

export const mascot = Mascot.getInstance();

const engine = new ex.Engine({
	width: 960,
	height: 540,
	displayMode: ex.DisplayMode.FitScreen,
	backgroundColor: ex.Color.fromHex('#05070c'),
	pixelArt: true,
	pixelRatio: 2
});

const loader = new ex.Loader(Object.values(Resources));
// The start screen's button unlocks the audio instead of Excalibur's Play button.
loader.suppressPlayButton = true;

async function main(): Promise<void> {
	const [museum] = await Promise.all([loadMuseum(), engine.start(loader)]);
	const { mode, pseudo } = await startScreen(museum.title);
	await ex.WebAudio.unlock();
	// Dev only: ?countdown=15 shortens the countdown to test the end of a run.
	const devCountdown = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('countdown')) : 0;
	const run = new Run(mode, pseudo, devCountdown > 0 ? devCountdown : museum.countdownSeconds);
	engine.addScene('game', new GameScene(museum, run, new Hud()));
	await engine.goToScene('game');
}

void main();
