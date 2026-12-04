import './mascot.css';
import xutUrl from './images/xut.png';

export class Mascot {
	static messagedico: Record<string, string> = {
		aide: "Je suis là pour t'aider !",
		bienvenue: 'Bienvenue sur le site !',
		merci: 'De rien !',
		'au revoir': 'Au revoir !',
		erreur: 'Une erreur est survenue.',
		chargement: 'Chargement en cours...'
	};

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
			<div id="mascot-image"><img src="${xutUrl}" alt="Mascotte" /></div>
		`;
		this.bulle = this.root.querySelector('#mascot-bulle')!;
		this.messageEl = this.root.querySelector('#mascot-message')!;
		parent.appendChild(this.root);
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

window.addEventListener('museum:game:start', () => {
	const mascot = Mascot.getInstance();
	mascot.messageOpen('Bienvenue !', 3000);
});

window.addEventListener('museum:floor:enter', (event) => {
	const { floor, firstVisit } = event.detail;
	const mascot = Mascot.getInstance();
	if (firstVisit) {
		mascot.messageOpen('vous dans l\'étage ' + floor, 3000);
	}
});

window.addEventListener('museum:room:enter', () => {
	const mascot = Mascot.getInstance();
	// const message = 'Bienvenue dans la salle du';
	// message += ' musée';
	// mascot.messageOpen(message, 3000);
});

window.addEventListener('museum:door:effect', () => {
	const mascot = Mascot.getInstance();
	mascot.messageOpen('Une porte a été activée !', 3000);
});

window.addEventListener('museum:wall:shot', () => {
	const mascot = Mascot.getInstance();
	mascot.messageOpen('Un mur a été touché !', 3000);
});

window.addEventListener('museum:player:idle', () => {
	const mascot = Mascot.getInstance();
	mascot.messageOpen('Le joueur est inactif.', 3000);
});

window.addEventListener('museum:timer:low', () => {
	const mascot = Mascot.getInstance();
	mascot.messageOpen('Le temps est presque écoulé !', 3000);
});

window.addEventListener('museum:anomaly:near', () => {
	const mascot = Mascot.getInstance();
	mascot.messageOpen('Le jeu est terminé !', 3000);
});
