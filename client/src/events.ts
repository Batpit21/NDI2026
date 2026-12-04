// Game events sent on `window`. Every event carries a `detail`: listeners can
// read `event.detail` without a check, and `emit` will not compile without one.

// Types follow the museum data (server/text/data.js): room ids are strings
// like "1:2", floor ids and plaques are numbers.
export interface NearestExit {
	kind: 'door' | 'stairs';
	/** Door plaque, or ▲ / ▼ for stairs. */
	label: string;
	direction: 'haut' | 'bas' | 'gauche' | 'droite';
	steps: number;
}

export interface MuseumEventMap {
	'museum:game:start': { countdownSeconds: number };
	'museum:floor:enter': { floor: number; firstVisit: boolean };
	'museum:room:enter': { roomId: string; firstVisit: boolean };
	'museum:exhibit:open': { roomId: string; key: string };
	'museum:door:effect': { plaque: number; effect: string; durationS: number };
	/** x, y: the tile; screenX, screenY: the same spot in page pixels (for the mascot). */
	'museum:wall:shot': { breakable: boolean; x: number; y: number; screenX?: number; screenY?: number };
	/**
	 * No input for 30 s (then every 30 s). `nearest`: the closest unvisited door,
	 * else the stairs, else any door, with the first direction and the steps to it.
	 */
	'museum:player:idle': { seconds: number; nearest?: NearestExit };
	'museum:timer:low': { secondsLeft: number };
	'museum:anomaly:near': { id: number };
	'museum:sequence': { plaques: number[]; to: string };
	'museum:game:end': { reason: 'exit' | 'timeout'; score: number };
	/** Mascot -> game: highlight the breakable walls for 3 s (hammer scent, H). */
	'museum:mascot:hammer': Record<string, never>;
	/** Game -> mascot: how many were shown, and hidden ones (secretWalls, A5). */
	'museum:mascot:hammer:result': { shown: number; hidden: number };
	/** Mascot -> game: its settings have the focus, the game ignores keys. */
	'museum:ui:focus': { focused: boolean };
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
