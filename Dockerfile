# The hosted AdMitra studio: the studio page (app/) and the API (/api/*), as run on a free Render web
# service (render.yaml). No secrets in the image: visitors bring their own Claude key, which arrives per
# request in the X-Anthropic-Key header and is never stored. No Chromium: the hosted studio writes copy only.
# Render sets PORT (usually 10000); without it the studio listens on 7860.
#   docker build -t admitra .
#   docker run --rm -p 127.0.0.1:7860:7860 admitra        then open http://127.0.0.1:7860
FROM node:22-slim
ENV NODE_ENV=production PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
WORKDIR /app
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --chown=node:node src ./src
COPY --chown=node:node app ./app
# Run as the image's non-root "node" user.
USER node
EXPOSE 7860
CMD ["sh", "-c", "exec node src/cli.js studio --host 0.0.0.0 --port ${PORT:-7860}"]
