# One always-on server (SPEC 12): Express serves the game, the curl screens,
# the visit pages and /api. Scores and guestbooks go to /data: mount a
# persistent volume there, or they are lost on every redeploy.
FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server/index.js", "--prod"]
