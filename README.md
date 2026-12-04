# Musée des Souvenirs du Futur

La Nuit de l'Info 2026. Jeu en [Excalibur.js](https://excaliburjs.com/docs), servi par Express, construit avec Vite.

## Lancer

```sh
npm install
npm run dev        # Express + Vite (rechargement à chaud) sur http://localhost:3000
```

Production :

```sh
npm run build      # Vite construit client/ dans client/dist
npm start          # Express sert client/dist et /api sur $PORT (3000 par défaut)
```

`npm run typecheck` vérifie le TypeScript du client.

## Organisation

```
server/index.js     Express : écrans curl, pages de visite, /api, puis le jeu (Vite en dev, client/dist en prod)
server/text/        écrans texte pour curl (P2)
server/views/       pages de visite HTML (P2)
scripts/            outils (npm run check:width : 80 colonnes max)
client/index.html   page du jeu
client/src/main.ts  moteur Excalibur + chargement des ressources
client/src/game/    scènes, acteurs, grille, images et sons
vite.config.js      racine Vite = client/
```

Les routes `/api` se déclarent dans le routeur `api` de `server/index.js`. Le jeu est servi sur `/`.

Le code de départ (scarabée en grille) vient de l'exemple Excalibur [sample-grid](https://github.com/excaliburjs/sample-grid), sous licence BSD-2-Clause (voir `LICENSE`).
