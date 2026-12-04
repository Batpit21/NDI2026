// Test page for the mascot's animations: /test/mascot-animation (dev server only).
import { Mascot } from './mascot';

const mascot = Mascot.getInstance();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const frameNames = ['normale', 'penchée', 'smear'];
const frameName = (i: number) => `${i} (${frameNames[i] ?? '?'})`;

// --- Images: one button per frame, the active one is outlined.
const frameButtons = mascot.imageList.map((url, i) => {
	const b = document.createElement('button');
	b.title = `setimage(${i})`;
	b.innerHTML = `<img src="${url}" alt="" /><span>${frameName(i)}</span>`;
	b.addEventListener('click', () => mascot.setimage(i));
	$('frames').append(b);
	return b;
});
$('next').addEventListener('click', () => mascot.nextimage());
$('next-noloop').addEventListener('click', () => mascot.nextimagenoLoop());

// --- Head tilt: the durations of Mascot.tiltSequence can be changed live.
Mascot.tiltSequence.forEach((step, i) => {
	const label = document.createElement('label');
	label.append(`étape ${i + 1} : image ${frameName(step[0])}, durée (ms) `);
	const input = document.createElement('input');
	input.type = 'number';
	input.min = '0';
	input.step = '10';
	input.value = String(step[1]);
	input.addEventListener('input', () => (step[1] = Number(input.value)));
	label.append(input);
	$('tilt-steps').append(label);
});
$('tilt').addEventListener('click', () => mascot.playTilt());

// --- Idle loop.
const interval = $<HTMLInputElement>('interval');
interval.value = String(mascot.imageInterval);
interval.addEventListener('input', () => (mascot.imageInterval = Number(interval.value)));
$('start').addEventListener('click', () => mascot.startImageAnimation());
$('stop').addEventListener('click', () => mascot.stopImageAnimation());

// --- Animation types: choose animatype, and play its list of frames one after the other.
const type = $<HTMLSelectElement>('type');
for (const name of Object.keys(mascot.imageDicoType)) type.add(new Option(name, name, false, name === mascot.animatype));
const showTypeFrames = () =>
	($('type-frames').textContent = `images : ${mascot.imageDicoType[type.value].map(frameName).join(' → ')}`);
type.addEventListener('change', () => {
	mascot.animatype = type.value;
	showTypeFrames();
});
showTypeFrames();

let typeTimer: number | undefined;
$('type-play').addEventListener('click', () => {
	window.clearTimeout(typeTimer);
	const seq = mascot.imageDicoType[type.value];
	const delay = Number($<HTMLInputElement>('type-delay').value);
	const step = (i: number) => {
		mascot.setimage(seq[i]);
		if (i + 1 < seq.length) typeTimer = window.setTimeout(() => step(i + 1), delay);
	};
	step(0);
});

// --- Mascot.
$('speak').addEventListener('click', () => mascot.messageOpen('bienvenue', 2000));
$('reduce').addEventListener('click', () => mascot.reduceMascot());

// --- State and log: polled every frame, so idle and playTilt changes show too,
// with how long each image stayed on screen.
const log = $('log');
$('clear').addEventListener('click', () => (log.textContent = ''));
let shown = -1;
let shownAt = performance.now();
const t0 = performance.now();

function watch(now: number): void {
	const i = mascot.imageIndex;
	if (i !== shown) {
		if (shown !== -1 && log.firstElementChild) {
			log.firstElementChild.textContent += `  (restée ${Math.round(now - shownAt)} ms)`;
		}
		const li = document.createElement('li');
		li.textContent = `${((now - t0) / 1000).toFixed(2)} s  image ${frameName(i)}`;
		log.prepend(li);
		frameButtons.forEach((b, j) => b.classList.toggle('active', j === i));
		shown = i;
		shownAt = now;
	}
	$('state').textContent = [
		`imageIndex    : ${frameName(i)}`,
		`animatype     : ${mascot.animatype}`,
		`imageInterval : ${mascot.imageInterval} ms`,
		`reduit        : ${mascot.reduit}`,
		`mouvements réduits (système) : ${matchMedia('(prefers-reduced-motion: reduce)').matches}`
	].join('\n');
	requestAnimationFrame(watch);
}
requestAnimationFrame(watch);
