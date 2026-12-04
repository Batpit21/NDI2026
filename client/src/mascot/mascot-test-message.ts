// Test page for the mascot: /test/mascot (dev server only).
import { Mascot } from './mascot';

const mascot = Mascot.getInstance();
// Show shakes here even when the system asks for reduced motion (see Mascot.respectReducedMotion).
mascot.respectReducedMotion = false;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const text = $<HTMLInputElement>('text');
const timeout = $<HTMLInputElement>('timeout');
const state = $('state');

function render(): void {
	state.textContent = [
		`message : ${JSON.stringify(mascot.messageGet())}`,
		`timeout : ${mascot.timeout}`,
		`mute    : ${mascot.mute}`,
		`reduit  : ${mascot.reduit}`
	].join('\n');
}

/** Runs an action, then refreshes the state (now and once the bubble may have closed). */
function act(fn: () => void): void {
	fn();
	render();
	window.setTimeout(render, mascot.timeout + 50);
}

for (const key of Object.keys(Mascot.messagedico)) {
	const b = document.createElement('button');
	b.textContent = key;
	b.addEventListener('click', () => act(() => mascot.messageOpen(key, Number(timeout.value))));
	$('presets').appendChild(b);
}

$('open').addEventListener('click', () => act(() => mascot.messageOpen(text.value, Number(timeout.value))));
$('set').addEventListener('click', () => act(() => mascot.messageSet(text.value)));
$('close').addEventListener('click', () => act(() => mascot.messageClose()));
$('mute').addEventListener('click', () => act(() => mascot.muteMascot()));
$('reduce').addEventListener('click', () => act(() => mascot.reduceMascot()));

render();
