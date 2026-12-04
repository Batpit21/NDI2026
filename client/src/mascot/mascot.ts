import '../events';
import './mascot.css';
import xutUrl1 from './images/xut.png';
import xutUrl2 from './images/xuttilt.png';
import xuturl3 from './images/xutsmear.png';


export class Mascot {
	static messagedico: Record<string, string> = {
		aide: "Je suis là pour t'aider !",
		bienvenue: 'Bienvenue sur le site !',
		merci: 'De rien !',
		'au revoir': 'Au revoir !',
		erreur: 'Une erreur est survenue.',
		chargement: 'Chargement en cours...'
	};

	imageList: string[] = [xutUrl1, xutUrl2, xuturl3]
	imageIndex: number = 0;
	imageInterval: number = 5000; // Intervalle de changement d'image en millisecondes
	static instance: Mascot | null = null;
	mute = false;
	reduit = false;
	message = '';
	timeout = 3000;

	private root: HTMLDivElement;
	private bulle: HTMLDivElement;
	private messageEl: HTMLParagraphElement;
	private hideTimer: number | undefined;

	private constructor(parent: HTMLElement = document.body) {
		this.root = document.createElement('div');
		this.root.id = 'mascot';
		this.root.innerHTML = `
			<div id="mascot-bulle"><p id="mascot-message"></p></div>
			<div id="mascot-image"><img src="${this.imageList[this.imageIndex]}" alt="Mascotte" /></div>
		`;
		this.bulle = this.root.querySelector('#mascot-bulle')!;
		this.messageEl = this.root.querySelector('#mascot-message')!;
		parent.appendChild(this.root);
		this.startImageAnimation();
	}

	setimage(index: number): void {
		if (index < 0 || index >= this.imageList.length) {
			console.warn(`Invalid image index: ${index}`);
			return;
		}
		this.imageIndex = index;
		const imgEl = this.root.querySelector('#mascot-image img') as HTMLImageElement;
		imgEl.src = this.imageList[this.imageIndex];
	}

	nextimage(): void {
		this.setimage((this.imageIndex + 1) % this.imageList.length);
	}

	startImageAnimation(): void {
		setInterval(() => {
			this.nextimage();
		}, this.imageInterval);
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
		window.clearTimeout(this.hideTimer);
		this.messageSet(message);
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

window.addEventListener('museum:wall:shot', (event) => {
	const { breakable, x, y } = event.detail;
	const mascot = Mascot.getInstance();
	if (breakable) {
		mascot.messageOpen(`Vous avez tiré sur un mur cassable !`, 3000);
	} else {
		mascot.messageOpen(`Vous avez tiré sur un mur indestructible !`, 3000);
	}
});

window.addEventListener('museum:player:idle', (event) => {
	const { seconds } = event.detail;
	const mascot = Mascot.getInstance();
	if (seconds%30 < 1 && seconds >= 30) { // every 30 seconds, for example 30, 60, 90, ...
		mascot.messageOpen(`Vous êtes inactif depuis ${seconds} secondes.`, 3000);
	}
	
});

window.addEventListener('museum:timer:low', (event) => {
	const { secondsLeft } = event.detail;
	const mascot = Mascot.getInstance();
	// entre 19 et 20 ou 59 et 60 secondes ou en dessous de 5 secondes
	if ( (secondsLeft > 19 && secondsLeft <= 20) || (secondsLeft > 59 && secondsLeft <= 60) ||  (secondsLeft <= 5 && secondsLeft > 0) ) {
		mascot.messageOpen(`Il ne vous reste plus que ${secondsLeft} secondes !`, 3000);
	}
});

window.addEventListener('museum:anomaly:near', (event) => {
	const { id } = event.detail;
	const mascot = Mascot.getInstance();
	mascot.messageOpen(`Une anomalie est proche ! (id: ${id})`, 3000);
});
