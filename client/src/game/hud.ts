// HUD over the canvas, in HTML (readable by screen readers, unlike canvas
// text): floor indicator, room, countdown, score, running effects, room
// messages, the exhibit panel, the fade between rooms and the pause.
import './hud.css';
import type { Exhibit } from './api';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement): HTMLElementTagNameMap[K] => {
	const e = document.createElement(tag);
	e.className = cls;
	parent.appendChild(e);
	return e;
};

export function formatClock(seconds: number): string {
	const s = Math.max(0, Math.ceil(seconds));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class Hud {
	private root = document.createElement('div');
	private floor: HTMLSpanElement;
	private room: HTMLSpanElement;
	private timer: HTMLSpanElement;
	private score: HTMLSpanElement;
	private effects: HTMLUListElement;
	private toastEl: HTMLParagraphElement;
	private warning: HTMLParagraphElement;
	private hintEl: HTMLParagraphElement;
	private panel: HTMLElement;
	private fadeEl: HTMLDivElement;
	private pauseEl: HTMLDivElement;
	private toastTimer: ReturnType<typeof setTimeout> | undefined;

	constructor() {
		this.root.id = 'hud';
		const bar = el('div', 'hud-bar', this.root);
		const floorBox = el('span', 'hud-floor', bar);
		floorBox.title = 'Étage';
		el('span', 'hud-floor-label', floorBox).textContent = 'ÉTAGE';
		this.floor = el('span', 'hud-floor-num', floorBox);
		this.room = el('span', 'hud-room', bar);
		this.timer = el('span', 'hud-timer', bar);
		this.timer.setAttribute('aria-label', 'Compte à rebours');
		this.score = el('span', 'hud-score', bar);
		this.score.setAttribute('aria-label', 'Score');
		this.effects = el('ul', 'hud-effects', this.root);
		this.toastEl = el('p', 'hud-toast', this.root);
		this.toastEl.setAttribute('aria-live', 'polite');
		this.warning = el('p', 'hud-warning', this.root);
		this.warning.setAttribute('aria-live', 'polite');
		this.hintEl = el('p', 'hud-hint', this.root);
		this.panel = el('section', 'hud-exhibit', this.root);
		this.panel.setAttribute('aria-live', 'polite');
		this.panel.hidden = true;
		this.fadeEl = el('div', 'hud-fade', this.root);
		this.pauseEl = el('div', 'hud-pause', this.root);
		this.pauseEl.innerHTML = '<p><strong>Pause</strong></p><p>Échap pour reprendre</p>';
		this.pauseEl.hidden = true;
		document.body.appendChild(this.root);
	}

	setFloor(text: string): void {
		this.floor.textContent = text;
	}

	setRoom(text: string): void {
		this.room.textContent = text;
	}

	/** null hides the countdown (free visit). */
	setTimer(seconds: number | null): void {
		this.timer.hidden = seconds === null;
		if (seconds === null) return;
		this.timer.textContent = `⏳ ${formatClock(seconds)}`;
		this.timer.classList.toggle('low', seconds <= 60);
	}

	/** null hides the score (free visit). */
	setScore(score: number | null): void {
		this.score.hidden = score === null;
		if (score !== null) this.score.textContent = `★ ${Math.round(score)}`;
	}

	setEffects(list: Array<{ label: string; secondsLeft: number }>): void {
		const html = list.map((e) => `<li>${e.label} · ${e.secondsLeft} s</li>`).join('');
		if (this.effects.innerHTML !== html) this.effects.innerHTML = html;
	}

	/** A short message (room events, door effects, penalties). */
	toast(text: string, ms = 3500): void {
		this.toastEl.textContent = text;
		this.toastEl.classList.add('visible');
		clearTimeout(this.toastTimer);
		this.toastTimer = setTimeout(() => this.toastEl.classList.remove('visible'), ms);
	}

	/** Fixed text instead of flashes (prefers-reduced-motion). */
	setWarning(text: string | null): void {
		this.warning.textContent = text ?? '';
		this.warning.hidden = !text;
	}

	hint(text: string | null): void {
		this.hintEl.textContent = text ?? '';
		this.hintEl.hidden = !text;
	}

	showExhibit(ex: Exhibit | null): void {
		this.panel.hidden = !ex;
		if (!ex) return;
		this.panel.replaceChildren();
		const h = document.createElement('h2');
		h.textContent = ex.title;
		const year = document.createElement('span');
		year.className = 'year';
		year.textContent = String(ex.year);
		h.append(' ', year);
		const text = document.createElement('p');
		text.textContent = ex.text;
		this.panel.append(h, text);
		if (ex.fact) {
			const fact = document.createElement('p');
			fact.className = 'fact';
			fact.textContent = `↳ ${ex.fact}`;
			this.panel.append(fact);
		}
	}

	/** Fade to black (true) or back (false), 200 ms (SPEC 6). */
	fade(black: boolean): Promise<void> {
		this.fadeEl.classList.toggle('black', black);
		return new Promise((r) => setTimeout(r, 200));
	}

	setPaused(paused: boolean): void {
		this.pauseEl.hidden = !paused;
	}

	destroy(): void {
		this.root.remove();
	}
}
