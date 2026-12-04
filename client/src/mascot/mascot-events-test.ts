// Test page for the mascot's reactions to game events: /test/mascot-events (dev server only).
// Each event gets a form built from its default detail; "Envoyer" sends it with emit().
import { emit, type MuseumEventMap } from '../events';
import { Mascot } from './mascot';

type EventName = keyof MuseumEventMap;

/** Default detail of each event. Typed against MuseumEventMap: a missing event or field fails typecheck. */
const defaults: { [K in EventName]: MuseumEventMap[K] } = {
	'museum:game:start': { countdownSeconds: 300 },
	'museum:floor:enter': { floor: 1, firstVisit: true },
	'museum:room:enter': { roomId: '1:2', firstVisit: true },
	'museum:exhibit:open': { roomId: '1:2', key: 'A' },
	'museum:door:effect': { plaque: 3, effect: 'reverse', durationS: 10 },
	'museum:wall:shot': { breakable: true, x: 4, y: 7, screenX: 400, screenY: 300 },
	'museum:player:idle': { seconds: 30 },
	'museum:timer:low': { secondsLeft: 20 },
	'museum:anomaly:near': { id: 42 },
	'museum:sequence': { plaques: [1, 4, 2], to: '2:1' },
	'museum:game:end': { reason: 'exit', score: 1200 },
	'museum:mascot:hammer': {},
	'museum:mascot:hammer:result': { shown: 2, hidden: 1 },
	'museum:ui:focus': { focused: false }
};

/** Fields whose value is one of a fixed list. */
const choices: Partial<Record<string, string[]>> = {
	'museum:game:end.reason': ['exit', 'timeout']
};

// Show shakes here even when the system asks for reduced motion (see Mascot.respectReducedMotion).
Mascot.getInstance().respectReducedMotion = false;

const forms = document.getElementById('events')!;
const log = document.getElementById('log')!;

function logLine(text: string): void {
	const li = document.createElement('li');
	li.textContent = `${new Date().toLocaleTimeString()}  ${text}`;
	log.prepend(li);
}

/** Builds an input for one field, and returns a function that reads its value back with the right type. */
function field(name: EventName, key: string, value: unknown, parent: HTMLElement): () => unknown {
	const label = document.createElement('label');
	label.append(key + ' ');
	parent.append(label);

	const options = choices[`${name}.${key}`];
	if (options) {
		const select = document.createElement('select');
		for (const o of options) select.add(new Option(o, o, false, o === value));
		label.append(select);
		return () => select.value;
	}
	const input = document.createElement('input');
	label.append(input);
	if (typeof value === 'boolean') {
		input.type = 'checkbox';
		input.checked = value;
		return () => input.checked;
	}
	if (typeof value === 'number') {
		input.type = 'number';
		input.value = String(value);
		return () => Number(input.value);
	}
	if (Array.isArray(value)) {
		input.value = value.join(', ');
		input.placeholder = 'nombres séparés par des virgules';
		return () =>
			input.value
				.split(',')
				.map((s) => s.trim())
				.filter(Boolean)
				.map(Number);
	}
	input.value = String(value);
	return () => input.value;
}

for (const name of Object.keys(defaults) as EventName[]) {
	const fs = document.createElement('fieldset');
	const legend = document.createElement('legend');
	legend.textContent = name;
	fs.append(legend);

	const readers = Object.entries(defaults[name]).map(([key, value]) => [key, field(name, key, value, fs)] as const);

	const send = document.createElement('button');
	send.textContent = 'Envoyer';
	send.addEventListener('click', () => {
		const detail = Object.fromEntries(readers.map(([key, read]) => [key, read()]));
		// The form keeps each field's type, so the detail matches MuseumEventMap[name].
		emit(name, detail as MuseumEventMap[typeof name]);
	});
	fs.append(send);
	forms.append(fs);

	// Log what actually went out on window, as the mascot's listeners see it.
	window.addEventListener(name, (e) => logLine(`${name} ${JSON.stringify(e.detail)}`));
}
