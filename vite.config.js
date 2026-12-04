import { defineConfig } from 'vite';

// The client lives in client/ and is built to client/dist, which Express serves in production.
export default defineConfig({
	root: 'client',
	publicDir: 'public',
	build: {
		outDir: 'dist',
		emptyOutDir: true,
		// Excalibur alone is ~550 kB minified.
		chunkSizeWarningLimit: 1000
	}
});
