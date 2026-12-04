import '../events';
import { mulberry32 } from '../utile';
import './mascot.css';
import xutUrl1 from './images/xut.png';
import xutUrl2 from './images/xuttilt.png';
import xuturl3 from './images/xutsmear.png';


// Lettre latine -> lettre cyrillique de la même taille, pour que le texte ne
// bouge pas quand une lettre est corrompue : même hauteur (lettre courte, qui
// monte, qui descend) et largeur à ±15 % au plus (mesurées en sans-serif).
// Pas de а, е, о, р, с… cyrilliques : identiques aux latines, la corruption ne se verrait pas.
// Tous les caractères sont dans le bloc Unicode cyrillique (U+0400–U+04FF).
// f, j et l n'ont aucun équivalent de leur taille : ils ne sont jamais corrompus.
const corruptedMessages: Record<string, string> = {
	// courtes (hauteur d'un x)
	"a" : "ә",
	"c" : "є",
	"e" : "э",
	"m" : "ш",
	"n" : "и",
	"o" : "ө",
	"r" : "г",
	"s" : "з",
	"u" : "п",
	"v" : "ѧ",
	"w" : "ѡ",
	"x" : "ӿ",
	"z" : "ч",
	// qui montent (le point du i compte comme une montée)
	"b" : "б",
	"d" : "ѣ",
	"h" : "ћ",
	"i" : "ї",
	"k" : "ќ",
	"t" : "ї",
	// qui descendent
	"g" : "ҕ",
	"p" : "ҏ",
	"q" : "ӄ",
	"y" : "ү",
	// majuscules (hauteur des capitales, sans accent qui dépasserait)
	"A" : "Ѧ",
	"B" : "Б",
	"C" : "Э",
	"D" : "Ә",
	"E" : "Є",
	"F" : "Ғ",
	"G" : "Ѳ",
	"H" : "П",
	"I" : "ї",
	"J" : "Ү",
	"K" : "Ҝ",
	"L" : "Ұ",
	"M" : "Ѫ",
	"N" : "И",
	"O" : "Ө",
	"P" : "Ҏ",
	"Q" : "Ҩ",
	"R" : "Я",
	"S" : "З",
	"T" : "Г",
	"U" : "Ҡ",
	"V" : "Л",
	"W" : "Ш",
	"X" : "Ӿ",
	"Y" : "Ч",
	"Z" : "Ӡ",
	" " : "_", // espace insécable, pour que le texte ne bouge pas quand un espace est corrompu
	"." : ":",
	"," : ";",
	"!" : "¡",
	"?" : "¿",
	"'" : "’",
	'"' : "„",
	"-" : "–",
	"(" : "[",
	")" : "]",
	"[" : "{",
	"]" : "}",
	"{" : "«",
	"}" : "»"

};

/** Lettre corrompue, ou undefined si la lettre n'a pas d'équivalent. */
function corruptChar(char: string): string | undefined {
	return corruptedMessages[char];
}

export class Mascot {
	static messagedico: Record<string, string> = {
		aide: "Je suis là pour t'aider !",
		bienvenue: 'Bienvenue sur le site !',
		merci: 'De rien !',
		'au revoir': 'Au revoir !',
		erreur: 'Une erreur est survenue.',
		chargement: 'Chargement en cours...'
	};

	// Frames: 0 = pose normale, 1 = tête penchée, 2 = smear (transition entre les deux).
	imageList: string[] = [xutUrl1, xutUrl2, xuturl3];
	imageDicoType: Record<string, number[]> = {
		"blabla": [0, 2, 1, 1, 2, 0],
		"break": [0, 1,  2, 1,  2, 1,  2, 2, 2, 0 ],
		"breakfailed": [0, 1,   2, 2, 2,  2, 2, 2,   2, 2, 2,  2, 2, 2,   0 ],
		"anomaly": [0, 1, 2, 1, 2, 2, 0],
		"trauma": [0, 1,   2, 2, 2, 2, 2,  2, 2, 2, 2, 2,  0],
		"meurtre": [0, 1,   2, 2, 2, 2, 2,  2, 2, 2, 2, 2,  2, 2, 2, 2, 2,   0]
	};
	/**
	 * Tremblement à chaque étape de imageDicoType (intensité en px, 0 = immobile).
	 * Même nombre de valeurs que d'images dans le type correspondant.
	 */
	tremblementDico: Record<string, number[]> = {
		"blabla": [0, 0, 0, 0, 0, 0],
		"break": [0, 0,  3, 0,  3, 0,  4, 3, 2, 0 ],
		"breakfailed": [0, 0,   12, 11, 10,  9, 8, 7,   6, 5, 4,  3, 2, 1,   0 ],
		"anomaly": [0, 0, 2, 1, 2, 2, 0],
		"trauma": [0, 0,   2, 2, 2, 3, 3,  3, 2, 2, 2, 1,  0],
		"meurtre": [0, 0,   1, 2, 2, 3, 3,  4, 5, 6, 7, 8,  10, 12, 12, 12, 12,  0]
	};
	/** Durée de chaque étape de playAnimation, en ms. */
	animStepMs = 200;
	imageIndex: number = 0;
	/** Délai entre deux mouvements de tête au repos, en ms (un peu de hasard autour). */
	imageInterval: number = 5000;
	/** Mouvement de tête : [frame, durée en ms]. Le smear ne doit passer qu'un instant. */
	static tiltSequence: [number, number][] = [
		[2, 90],
		[1, 1200],
		[2, 90],
		[0, 0]
	];
	static instance: Mascot | null = null;
	mute = false;
	reduit = false;
	message = '';
	timeout = 3000;
	animatype = "blabla";
	/**
	 * true : pas de tremblement ni de mouvement au repos quand le système demande
	 * moins d'animations (Windows : « Effets d'animation » désactivé).
	 * Les pages de test le mettent à false pour pouvoir tout voir.
	 */
	respectReducedMotion = true;

	private root: HTMLDivElement;
	private bulle: HTMLDivElement;
	private messageEl: HTMLParagraphElement;
	private hideTimer: number | undefined;
	private frames: HTMLImageElement[];
	private idleTimer: number | undefined;
	private frameTimer: number | undefined;
	private animating = false;
	private imageBox: HTMLDivElement;
	private shakeTimer: number | undefined;
	/** Tremblement demandé par shake() (px). */
	private shakeBase = 0;
	/** Tremblement de l'étape en cours de playAnimation (px). */
	private shakeAnim = 0;
	/** Décalage actuel par rapport à la place normale (coin en bas à droite), en px. */
	private offset = { x: 0, y: 0 };
	private moveTimer: number | undefined;
	/** Numéro de l'animation en cours (voir interruptAnimation). */
	private animRun = 0;

	private enMouvement = false;
	/** Termine tout de suite l'attente de l'étape en cours de playAnimation. */
	private wakeAnim: (() => void) | undefined;

	private constructor(parent: HTMLElement = document.body) {
		this.root = document.createElement('div');
		this.root.id = 'mascot';
		// Every frame is in the page from the start and only the visible one changes:
		// no download when switching, so no flicker.
		this.root.innerHTML = `
			<div id="mascot-bulle"><p id="mascot-message"></p></div>
			<div id="mascot-image">${this.imageList
				.map((url, i) => `<img src="${url}" alt="${i === 0 ? 'Mascotte' : ''}" class="${i === this.imageIndex ? 'active' : ''}" />`)
				.join('')}</div>
		`;
		this.bulle = this.root.querySelector('#mascot-bulle')!;
		this.messageEl = this.root.querySelector('#mascot-message')!;
		this.frames = [...this.root.querySelectorAll<HTMLImageElement>('#mascot-image img')];
		this.imageBox = this.root.querySelector('#mascot-image')!;
		parent.appendChild(this.root);
		// Pas d'animation au repos par défaut : la mascotte ne bouge que quand on le lui
		// demande (messageOpen, playTilt, shake). Appeler startImageAnimation() pour l'activer.
	}

	/** Sets the active image to the one at the given index (0 … imageList.length - 1). */
	setimage(index: number): void {
		if (!Number.isInteger(index) || index < 0 || index >= this.frames.length) {
			console.warn(`Invalid image index: ${index}`);
			return;
		}
		this.frames[this.imageIndex].classList.remove('active');
		this.imageIndex = index;
		this.frames[this.imageIndex].classList.add('active');
	}

	setEnMouvement(enMouvement: boolean): void {
		this.enMouvement = enMouvement;
	}
	getEnMouvement(): boolean {
		return this.enMouvement;
	}
	/** Moves to the next image in the current animation type. */
	nextimage(): void {
		
			this.setimage((this.imageIndex + 1) % this.imageDicoType[this.animatype].length);
		

	}

	nextimagenoLoop(): void {
		if (this.imageIndex + 1 < this.imageDicoType[this.animatype].length) {
			this.setimage(this.imageIndex + 1);
		}
	}

	/**
	 * Joue une fois un type d'animation : les images de imageDicoType[type], une
	 * toutes les stepMs ms, avec à chaque étape le tremblement de tremblementDico[type].
	 * Interrompt l'animation en cours.
	 * @returns une promesse résolue à la fin de l'animation : true si elle est allée au
	 * bout, false si une autre animation (ou stopImageAnimation) l'a interrompue.
	 * `await mascot.playAnimation('break')` attend donc la fin avant de continuer.
	 */
	async playAnimation(type = this.animatype, stepMs = this.animStepMs): Promise<boolean> {
		const images = this.imageDicoType[type];
		if (!images) {
			console.warn(`Unknown animation type: ${type}`);
			return false;
		}
		const shakes = this.tremblementDico[type] ?? [];
		if (shakes.length !== images.length) {
			console.warn(`tremblementDico["${type}"] a ${shakes.length} valeurs pour ${images.length} images`);
		}
		// This run's number: a later playAnimation (or stopImageAnimation) changes it,
		// which ends this loop at its next step.
		const run = this.interruptAnimation();
		this.animatype = type;
		this.animating = true;
		for (let i = 0; i < images.length; i++) {
			this.setimage(images[i]);
			// The image and its shake change together, at every step. A missing value or 0 =
			// no shake from the animation (a shake() running at the same time keeps going).
			this.shakeAnim = shakes[i] ?? 0;
			this.applyShake();
			await this.animSleep(stepMs);
			if (run !== this.animRun) return false; // interrompue : la suivante a pris la main
		}
		this.shakeAnim = 0;
		this.applyShake();
		this.animating = false;
		return true;
	}

	/** Stops the running playAnimation / playTilt (its promise resolves to false). Returns the new run number. */
	private interruptAnimation(): number {
		window.clearTimeout(this.frameTimer);
		this.wakeAnim?.(); // an interrupted playAnimation must not stay pending
		this.wakeAnim = undefined;
		return ++this.animRun;
	}

	/** Waits ms between two steps; interruptAnimation() ends the wait early. */
	private animSleep(ms: number): Promise<void> {
		return new Promise((resolve) => {
			this.wakeAnim = resolve;
			this.frameTimer = window.setTimeout(() => {
				this.wakeAnim = undefined;
				resolve();
			}, ms);
		});
	}

	/** Plays the head tilt once (normal → smear → penchée → smear → normal). */
	playTilt(): void {
		if (this.animating) return;
		this.animating = true;
		const steps = Mascot.tiltSequence;
		const step = (i: number) => {
			const [frame, duration] = steps[i];
			this.setimage(frame);
			if (i + 1 < steps.length) this.frameTimer = window.setTimeout(() => step(i + 1), duration);
			else this.animating = false;
		};
		step(0);
	}

	/**
	 * Boucle au repos : un mouvement de tête toutes les ~imageInterval ms, jusqu'à
	 * stopImageAnimation(). Ne démarre pas toute seule. Rien si motionAllowed() est faux.
	 */
	startImageAnimation(): void {
		this.stopImageAnimation();
		if (!this.motionAllowed()) return;
		const schedule = () => {
			const delay = this.imageInterval * (0.7 + Math.random() * 0.6);
			this.idleTimer = window.setTimeout(() => {
				this.playTilt();
				schedule();
			}, delay);
		};
		schedule();
	}

	stopImageAnimation(): void {
		window.clearTimeout(this.idleTimer);
		this.interruptAnimation();
		this.animating = false;
		this.shakeAnim = 0;
		this.applyShake();
		this.setimage(0);
	}

	setAnimationType(type: string): void {
		if (!this.imageDicoType[type]) {
			console.warn(`Unknown animation type: ${type}`);
			return;
		}
		this.animatype = type;
	}

	/** Faux si le système demande moins d'animations et que respectReducedMotion est vrai. */
	motionAllowed(): boolean {
		return !this.respectReducedMotion || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	/**
	 * Fait trembler la mascotte (l'image seulement : la bulle reste lisible).
	 * @param intensite amplitude en pixels (0 = arrête)
	 * @param duree durée en ms (0 = tremble jusqu'à stopShake)
	 */
	shake(intensite = 3, duree = 400): void {
		window.clearTimeout(this.shakeTimer);
		this.shakeBase = Math.max(0, intensite);
		if (this.shakeBase > 0 && duree > 0) {
			this.shakeTimer = window.setTimeout(() => {
				this.shakeBase = 0;
				this.applyShake();
			}, duree);
		}
		this.applyShake();
	}

	/** Arrête tout tremblement : celui de shake() et celui de l'animation en cours. */
	stopShake(): void {
		window.clearTimeout(this.shakeTimer);
		this.shakeBase = 0;
		this.shakeAnim = 0;
		this.applyShake();
	}

	/**
	 * Two shakes can run at once: the one from shake() and the one from the current
	 * step of playAnimation. Neither cancels the other: the strongest one is shown.
	 */
	private applyShake(): void {
		const intensite = Math.max(this.shakeBase, this.shakeAnim);
		if (intensite > 0 && this.motionAllowed()) {
			this.imageBox.style.setProperty('--shake', `${intensite}px`);
			this.imageBox.classList.add('shaking');
		} else {
			this.imageBox.classList.remove('shaking');
		}
	}

	/**
	 * Déplace temporairement la mascotte : le centre de son image va en (x, y), en px
	 * dans la fenêtre (comme clientX / clientY d'un clic). Elle reste toujours entière à l'écran.
	 * @param duree temps passé là-bas en ms avant de revenir dans son coin (0 = reste jusqu'à moveBack)
	 * @param trajetMs durée du trajet en ms (instantané si le système demande moins d'animations)
	 */
	async moveTo(x: number, y: number, trajetMs = 500): Promise<void> {
		window.clearTimeout(this.moveTimer);
		// Where the image is without any move: its current place minus the offset shown
		// right now (mid-trip, that is not this.offset yet).
		const r = this.imageBox.getBoundingClientRect();
		const [shownX = 0, shownY = 0] = getComputedStyle(this.root).translate.split(' ').map(parseFloat);
		const homeX = r.left + r.width / 2 - (Number.isNaN(shownX) ? 0 : shownX);
		const homeY = r.top + r.height / 2 - (Number.isNaN(shownY) ? 0 : shownY);
		// Keep the whole image inside the window.
		const cx = Math.min(Math.max(x, r.width / 2), window.innerWidth - r.width / 2);
		const cy = Math.min(Math.max(y, r.height / 2), window.innerHeight - r.height / 2);
		this.setOffset(cx - homeX, cy - homeY, trajetMs);
		// The bubble normally sits above and to the left: flip it if it would leave the window.
		const bulleW = 222; // 200px + padding + border (see mascot.css)
		this.root.classList.toggle('bulle-a-droite', cx + r.width / 2 - bulleW < 0);
		this.root.classList.toggle('bulle-dessous', cy - r.height / 2 < 100);
		// if (duree > 0) this.moveTimer = window.setTimeout(() => this.moveBack(trajetMs), trajetMs + duree);
		return new Promise(resolve => setTimeout(resolve, trajetMs));
	}

	/** Ramène la mascotte à sa place (coin en bas à droite). */
	async moveBack(trajetMs = 500): Promise<void> {
		window.clearTimeout(this.moveTimer);
		this.setOffset(0, 0, trajetMs);
		this.root.classList.remove('bulle-a-droite', 'bulle-dessous');
		return new Promise(resolve => setTimeout(resolve, trajetMs));
	}

	/** Vrai si la mascotte n'est pas à sa place normale. */
	isMoved(): boolean {
		return this.offset.x !== 0 || this.offset.y !== 0;
	}

	private setOffset(dx: number, dy: number, trajetMs: number): void {
		this.offset = { x: Math.round(dx), y: Math.round(dy) };
		this.root.style.setProperty('--move-ms', `${this.motionAllowed() ? trajetMs : 0}ms`);
		this.root.style.translate = `${this.offset.x}px ${this.offset.y}px`;
	}

	static getInstance(): Mascot {
		if (!Mascot.instance) {
			Mascot.instance = new Mascot();
		}
		return Mascot.instance;
	}

	messageGet(): string {
		return this.message;
	}

	/** Sets the bubble text. A key of `messagedico` is replaced by its message. */
	messageSet(message: string): void {
		this.message = Mascot.messagedico[message] ?? message;
		this.messageEl.textContent = this.message;
		this.bulle.classList.toggle('visible', this.message !== '' && !this.mute);
	}

	messageClose(): void {
		window.clearTimeout(this.hideTimer);
		this.timeout = 0;
		this.messageSet('');
	}

	/** Shows a message, then hides it after `timeout` ms (0 = stays open). */
	messageOpen(message: string, timeout = 3000): void {
		if (this.mute || this.reduit) return;
		window.clearTimeout(this.hideTimer);
		this.messageSet(message);
		if (this.message !== '' && !this.mute) this.playTilt(); // la mascotte réagit quand elle parle
		this.timeout = timeout;
		if (timeout > 0) {
			this.hideTimer = window.setTimeout(() => this.messageClose(), timeout);
		}
	}

	muteMascot(): void {
		this.mute = !this.mute;
		if (this.mute) this.messageClose();
	}

	reduceMascot(): void {
		this.reduit = !this.reduit;
		this.root.classList.toggle('reduit', this.reduit);
	}
}

window.addEventListener('museum:game:start', (event) => {
	const { countdownSeconds } = event.detail;
	const mascot = Mascot.getInstance();
	mascot.messageOpen('Bienvenue !', 3000 + countdownSeconds * 1000);
});

window.addEventListener('museum:floor:enter', (event) => {
	const { floor, firstVisit } = event.detail;
	const mascot = Mascot.getInstance();
	if (firstVisit) {
		mascot.messageOpen('vous êtes dans l\'étage ' + floor, 3000);
	}
});

window.addEventListener('museum:room:enter', (event) => {
	const { roomId, firstVisit } = event.detail;
	const mascot = Mascot.getInstance();
	if (firstVisit) {
		// TODO: get the object name from the roomId, e.g., "1:2" -> "objet 1-2"
		mascot.messageOpen('indice sur l\'objet ' + "TODO", 3000);
	}
});

window.addEventListener('museum:door:effect', (event) => {
	const { plaque, effect, durationS } = event.detail;
	const mascot = Mascot.getInstance();
	mascot.messageOpen(`L'effet de la plaque ${plaque} est : ${effect} (${durationS}s)`, 3000);
	
});

window.addEventListener('museum:wall:shot', async (event) => {
	// x, y are the tile; the game also sends the spot in page pixels.
	const { breakable, x, y, screenX = x, screenY = y } = event.detail;
	const mascot = Mascot.getInstance();
	if (mascot.getEnMouvement()) return;
	mascot.setEnMouvement(true);
	await mascot.moveTo(screenX, screenY);
	if (breakable) {
		
		await mascot.playAnimation('break', 150);
		await mascot.moveBack(500);	
		mascot.messageOpen(`Vous avez tiré sur un mur cassable !`, 3000);
	} else {
		
		await mascot.playAnimation('breakfailed', 150);
		await mascot.moveBack(500);
		mascot.messageOpen(`Vous avez tiré sur un mur indestructible !`, 3000);
	}
	mascot.setEnMouvement(false);
	
});

window.addEventListener('museum:player:idle', (event) => {
	const { seconds, nearest } = event.detail;
	const mascot = Mascot.getInstance();
	if (seconds%30 < 1 && seconds >= 30) { // every 30 seconds, for example 30, 60, 90, ...
		// SPEC 8: point to the nearest unvisited door, or the stairs.
		const where = nearest
			? `${nearest.kind === 'door' ? `Porte ${nearest.label}` : `Escalier ${nearest.label}`} : ${nearest.steps} pas, commence vers ${nearest.direction === 'haut' || nearest.direction === 'bas' ? 'le' : 'la'} ${nearest.direction}.`
			: 'Cherche une porte : il y en a forcément une.';
		mascot.messageOpen(where, 5000);
	}
	
});

window.addEventListener('museum:timer:low', (event) => {
	const { secondsLeft } = event.detail;
	const mascot = Mascot.getInstance();
	// entre 19 et 20 ou 59 et 60 secondes ou en dessous de 5 secondes
	if ( (secondsLeft > 19 && secondsLeft <= 20) || (secondsLeft > 59 && secondsLeft <= 60) ||  (secondsLeft <= 5 && secondsLeft > 0) ) {
		mascot.messageOpen(`Il ne vous reste plus que ${secondsLeft} secondes !`, 3000);
		if (secondsLeft <= 5) mascot.shake(6 - secondsLeft, 800); // de plus en plus fort jusqu'à 0
	}
});

window.addEventListener('museum:anomaly:near', (event) => {
	const { id } = event.detail;
	const mascot = Mascot.getInstance();
	mascot.playAnimation('anomaly', 200); // la mascotte parle
	mascot.messageOpen(corruptMessage(`ça me semble bizarre ici...`, id), 2000);
	mascot.shake(2, 2000); // léger, le temps du message
	
	 // la mascotte réagit quand elle parle
});



function corruptMessage(message: string, seed: number): string {
	const corruptionRate = 0.1; 
	let corruptedMessage = '';
	const random = mulberry32(seed);
	for (const char of message) {
		const corrupted = random() < corruptionRate ? corruptChar(char) : undefined;
		corruptedMessage += corrupted ?? char;
	}
	return corruptedMessage;
}

