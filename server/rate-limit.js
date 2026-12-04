// Small in-memory rate limit for POSTs (guestbook, scores): enough to stop a
// loop of curl -d from filling the guestbook. One server, so memory is fine.
/**
 * @param {{ max: number, windowMs: number }} options
 * @returns {import('express').RequestHandler}
 */
export function rateLimit({ max, windowMs }) {
	/** @type {Map<string, number[]>} */
	const hits = new Map();

	setInterval(() => {
		const cutoff = Date.now() - windowMs;
		for (const [ip, times] of hits) {
			const recent = times.filter((t) => t > cutoff);
			if (recent.length) hits.set(ip, recent);
			else hits.delete(ip);
		}
	}, windowMs).unref();

	return (req, res, next) => {
		const now = Date.now();
		const ip = req.ip ?? 'unknown';
		const recent = (hits.get(ip) ?? []).filter((t) => t > now - windowMs);
		if (recent.length >= max) {
			const retry = Math.ceil((recent[0] + windowMs - now) / 1000);
			res.set('Retry-After', String(retry));
			const msg = `Trop de requêtes : réessaie dans ${retry} s.`;
			if (req.path.startsWith('/api')) return res.status(429).json({ ok: false, error: msg });
			return res.status(429).type('text/plain; charset=utf-8').send(msg + '\n');
		}
		recent.push(now);
		hits.set(ip, recent);
		next();
	};
}
