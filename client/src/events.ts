// Game events sent on `window`. Every event carries a `detail`: listeners can
// read `event.detail` without a check, and `emit` will not compile without one.

// Types follow the museum data (server/text/data.js): room ids are strings
// like "1:2", floor ids and plaques are numbers.
export interface MuseumEventMap {
	'museum:game:start': { countdownSeconds: number };
	'museum:floor:enter': { floor: number; firstVisit: boolean };
	'museum:room:enter': { roomId: string; firstVisit: boolean };
	'museum:exhibit:open': { roomId: string; key: string };
	'museum:door:effect': { plaque: number; effect: string; durationS: number };
	'museum:wall:shot': { breakable: boolean; x: number; y: number };
	'museum:player:idle': { seconds: number };
	'museum:timer:low': { secondsLeft: number };
	'museum:anomaly:near': { id: number };
	'museum:sequence': { plaques: number[]; to: string };
	'museum:game:end': { reason: 'exit' | 'timeout'; score: number };
}

declare global {
	interface WindowEventMap extends MuseumEventMapEvents {}
}

type MuseumEventMapEvents = {
	[K in keyof MuseumEventMap]: CustomEvent<MuseumEventMap[K]>;
};

/** Sends a museum event on `window`. `detail` is required. */
export function emit<K extends keyof MuseumEventMap>(type: K, detail: MuseumEventMap[K]): void {
	window.dispatchEvent(new CustomEvent(type, { detail }));
}
