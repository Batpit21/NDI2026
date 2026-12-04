// Secret door sequences (SPEC 6): crossing plaque 6 then plaque 7 opens x:67.
export interface Sequence {
	plaques: number[];
	to: string;
}

/** The sequence completed by the plaques crossed so far (most recent last), if any. */
export function completedSequence(crossed: number[], sequences: Sequence[]): Sequence | null {
	for (const seq of sequences) {
		const tail = crossed.slice(-seq.plaques.length);
		if (tail.length === seq.plaques.length && seq.plaques.every((p, i) => tail[i] === p)) return seq;
	}
	return null;
}
