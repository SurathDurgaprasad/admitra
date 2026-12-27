# Portable build of the AdMitra server (no customer accounts; see HOSTING-PLAN.md).
# Production on Cloudflare uses worker/index.mjs instead.
FROM node:22-slim
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY app ./app
COPY server ./server
ENV PORT=8787
EXPOSE 8787
USER node
CMD ["node", "server/server.mjs"]
