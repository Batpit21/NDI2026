// Test page for the mascot's animations: /test/mascot-animation (dev server only).
import { Mascot } from './mascot';

const mascot = Mascot.getInstance();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Show every animation here, even when the system asks for reduced motion
// (otherwise shake and the idle loop do nothing on such a machine).
// Nothing is started here: the idle loop only runs after "startImageAnimation".
const respect = $<HTMLInputElement>('respect-reduced');
const applyRespect = () => {
	mascot.respectReducedMotion = respect.checked;
	if (!mascot.motionAllowed()) {
		mascot.stopShake();
		mascot.stopImageAnimation();
	}
};
respect.checked = false;
respect.addEventListener('change', applyRespect);
applyRespect();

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

// --- Shake.
$('shake').addEventListener('click', () =>
	mascot.shake(Number($<HTMLInputElement>('shake-intensity').value), Number($<HTMLInputElement>('shake-duration').value))
);
$('shake-stop').addEventListener('click', () => mascot.stopShake());

// --- Move.
const num = (id: string) => Number($<HTMLInputElement>(id).value);
const moveTo = (x: number, y: number) => mascot.moveTo(x, y, num('move-duration'), num('move-trip'));
$('move').addEventListener('click', () => moveTo(num('move-x'), num('move-y')));
$('move-back').addEventListener('click', () => mascot.moveBack(num('move-trip')));
// Click mode: a click anywhere outside the controls sends the mascot there.
document.addEventListener('click', (e) => {
	if (!$<HTMLInputElement>('move-click').checked) return;
	if ((e.target as HTMLElement).closest('button, input, select, label, #mascot')) return;
	$<HTMLInputElement>('move-x').value = String(e.clientX);
	$<HTMLInputElement>('move-y').value = String(e.clientY);
	moveTo(e.clientX, e.clientY);
});

// --- Idle loop.
const interval = $<HTMLInputElement>('interval');
interval.value = String(mascot.imageInterval);
interval.addEventListener('input', () => (mascot.imageInterval = Number(interval.value)));
$('start').addEventListener('click', () => mascot.startImageAnimation());
$('stop').addEventListener('click', () => mascot.stopImageAnimation());

// --- Animation types: choose animatype, and play it with playAnimation
// (images of imageDicoType + shakes of tremblementDico).
const type = $<HTMLSelectElement>('type');
for (const name of Object.keys(mascot.imageDicoType)) type.add(new Option(name, name, false, name === mascot.animatype));
const typeDelay = $<HTMLInputElement>('type-delay');
typeDelay.value = String(mascot.animStepMs);
typeDelay.addEventListener('input', () => (mascot.animStepMs = Number(typeDelay.value)));
const showTypeFrames = () => {
	const images = mascot.imageDicoType[type.value];
	const shakes = mascot.tremblementDico[type.value] ?? [];
	const warn = shakes.length !== images.length ? `\n⚠ ${shakes.length} tremblements pour ${images.length} images` : '';
	$('type-frames').textContent =
		`images        : ${images.join('  ')}\n` + `tremblements  : ${images.map((_, i) => shakes[i] ?? '-').join('  ')} (px)` + warn;
};
type.addEventListener('change', () => {
	mascot.animatype = type.value;
	showTypeFrames();
});
showTypeFrames();

$('type-play').addEventListener('click', () => mascot.playAnimation(type.value));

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
		`déplacée      : ${mascot.isMoved()}`,
		`tremble       : ${document.querySelector('#mascot-image')?.classList.contains('shaking') ?? false}`,
		`mouvements réduits (système) : ${matchMedia('(prefers-reduced-motion: reduce)').matches}`,
		`animations autorisées        : ${mascot.motionAllowed()}`
	].join('\n');
	requestAnimationFrame(watch);
}
requestAnimationFrame(watch);
