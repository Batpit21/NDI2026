// Sounds. The sample sounds (dig, clank) come from the Excalibur sample; the
// "surprising sounds" of sound:ID effects are synthesized with Web Audio, so
// there is no asset to license.

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
	try {
		ctx ??= new AudioContext();
		return ctx;
	} catch {
		return null;
	}
}

function tone(a: AudioContext, type: OscillatorType, from: number, to: number, start: number, length: number, gain = 0.08): void {
	const osc = a.createOscillator();
	const g = a.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(from, a.currentTime + start);
	osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), a.currentTime + start + length);
	g.gain.setValueAtTime(gain, a.currentTime + start);
	g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + length);
	osc.connect(g).connect(a.destination);
	osc.start(a.currentTime + start);
	osc.stop(a.currentTime + start + length + 0.02);
}

/** Plays the surprising sound of a sound:ID door effect. Unknown ids get a chime. */
export function playEffectSound(id: string): void {
	const a = audio();
	if (!a) return;
	switch (id) {
		case 'echo': // the same note, fading, four times
			for (let i = 0; i < 4; i++) tone(a, 'sine', 660, 640, i * 0.22, 0.2, 0.08 / (i + 1));
			break;
		case 'robot':
			[220, 330, 262, 392].forEach((f, i) => tone(a, 'square', f, f, i * 0.09, 0.08, 0.04));
			break;
		case 'glitch':
			for (let i = 0; i < 8; i++) tone(a, 'sawtooth', 200 + ((i * 337) % 900), 80, i * 0.03, 0.04, 0.05);
			break;
		case 'modem': // a 56k handshake, shortened
			tone(a, 'sine', 1200, 2400, 0, 0.35, 0.05);
			tone(a, 'square', 980, 1180, 0.35, 0.3, 0.03);
			tone(a, 'sawtooth', 2100, 1300, 0.65, 0.35, 0.03);
			break;
		default:
			tone(a, 'triangle', 880, 1320, 0, 0.3);
	}
}
