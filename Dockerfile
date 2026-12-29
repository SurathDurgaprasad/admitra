# The hosted AdMitra studio: the studio page (app/) and the API (/api/*), as run on a free
# Hugging Face Space (Docker SDK, CPU basic). No secrets in the image: visitors bring their own Claude
# key, which arrives per request in the X-Anthropic-Key header and is never stored.
#   docker build -t admitra .
#   docker run --rm -p 127.0.0.1:7860:7860 admitra        then open http://127.0.0.1:7860
FROM node:22-slim
ENV NODE_ENV=production PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 PORT=7860
WORKDIR /app
# The node image's "node" user has uid 1000, as Hugging Face Spaces expects.
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --chown=node:node src ./src
COPY --chown=node:node app ./app
USER node
EXPOSE 7860
CMD ["sh", "-c", "exec node src/cli.js studio --host 0.0.0.0 --port ${PORT:-7860}"]
