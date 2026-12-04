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

`npm run typecheck` vérifie le TypeScript du client, `npm test` teste le serveur (stockage + API).

Variables d'environnement :

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `3000` | port d'écoute |
| `DATA_DIR` | `storage/` | dossier de `store.json` (scores + livres d'or). En ligne : un disque persistant |
| `NODE_ENV` | | `production` équivaut à `--prod` |

Avec Docker (hébergement) :

```sh
docker build -t musee .
docker run -d -p 3000:3000 -v musee-data:/data --restart unless-stopped musee
```

## Organisation

```
server/index.js     Express : en-têtes, écrans curl, pages de visite, /api, puis le jeu (Vite en dev, client/dist en prod) (P1)
server/api.js       routes /api (P1)
server/store.js     scores + livres d'or dans un fichier JSON, écritures atomiques (P1)
server/validate.js  pseudo, message, score, filtre de mots (P1)
server/text/        écrans texte pour curl (P2)
server/views/       pages de visite HTML (P2)
scripts/            outils (npm run check:width : 80 colonnes max)
client/index.html   page du jeu
client/src/main.ts  moteur Excalibur + chargement des ressources
client/src/game/    scènes, acteurs, grille, images et sons
vite.config.js      racine Vite = client/
```

## API (SPEC 5.3)

| Méthode + chemin | Renvoie / corps |
|---|---|
| `GET /api/museum` | titre, compte à rebours, étages visibles |
| `GET /api/rooms/:floor/:n` | la salle (marche aussi pour `-1` et `x/67`) |
| `GET /api/rooms/:floor/:n/guestbook` | `{ roomId, entries }`, les 20 derniers messages |
| `POST /api/rooms/:floor/:n/guestbook` | `{ pseudo, message }` → `201 { ok, entry }` ou `400 { ok, error }` |
| `GET /api/leaderboard?by=score\|time\|doors` | `{ by, entries }`, top 10 |
| `POST /api/scores` | `{ pseudo, score, timeMs, doors, clicks, floorsVisited, foundArchive }` → `201 { ok, rank }` |
| `GET /api/health` | `{ ok }` pour la supervision |

Pseudo : 3 à 16 caractères `[A-Za-z0-9_-]`. Message : 140 caractères maximum, filtre de mots. Les caractères de contrôle (`\x1b` en premier) sont supprimés avant stockage. 20 POST par minute et par IP au maximum (`429` au-delà). Chaque réponse porte `Vary: User-Agent, Accept`, `X-Memoire: fragmentee` et `X-Etages: 4,3,2,1,0,-1`.

La porte de l'accueil curl (`server/text/ascii_arts/door/base.txt`) est le dessin ASCII [« Vanishing Point »](https://www.asciiart.eu/art/878c0244c8baa8ca) de Felix Lee, signé « Lee » et « (FL) » : on garde sa signature, comme le demande asciiart.eu.

Le cadenas des salles fermées en curl (`server/text/ascii_arts/padlock.txt`) vient de [emojicombos.com](https://emojicombos.com/padlock-ascii-art).

Le code de départ (scarabée en grille) vient de l'exemple Excalibur [sample-grid](https://github.com/excaliburjs/sample-grid), sous licence BSD-2-Clause (voir `LICENSE`).
