// Tiny HTML helpers for the visit pages: escaping and the shared layout.

/** Escape text for HTML. */
export function esc(v: unknown): string {
	return String(v ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

/**
 * Tagged template: interpolated values are escaped, except arrays (joined)
 * and values wrapped with raw().
 */
export function html(strings: TemplateStringsArray, ...values: unknown[]): Raw {
	let out = strings[0];
	values.forEach((v, i) => {
		out += render(v) + strings[i + 1];
	});
	return raw(out);
}

function render(v: unknown): string {
	if (v instanceof Raw) return v.value;
	if (Array.isArray(v)) return v.map(render).join('');
	if (v === false || v == null) return '';
	return esc(v);
}

export class Raw {
	value: string;
	constructor(value: string) {
		this.value = value;
	}
	toString() {
		return this.value;
	}
}

/** Mark a string as already-safe HTML. */
export const raw = (s: string): Raw => new Raw(s);

/**
 * Full page with header, nav and footer (© 2026 on the web: anomaly A7).
 */
export function page({ title, origin, body, script }: { title: string; origin: string; body: Raw; script?: string }): string {
	return html`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Musée des Souvenirs du Futur</title>
<link rel="stylesheet" href="/visite.css">
</head>
<body class="visite">
<header>
	<a class="brand" href="/">Musée des Souvenirs du Futur</a>
	<nav aria-label="Visite">
		<a href="/etages">Étages</a>
		<a href="/carte">Plan</a>
		<a href="/classement">Classement</a>
		<a href="/requin">Le requin</a>
		<a href="/aide">Aide</a>
	</nav>
</header>
<main>${body}</main>
<footer>
	<span>© 2026 Musée des Souvenirs du Futur</span>
	<span>Aussi dans un terminal : <code>curl -sL ${origin}</code></span>
</footer>
${script ? raw(`<script>${script}</script>`) : ''}
</body>
</html>`.toString();
}
