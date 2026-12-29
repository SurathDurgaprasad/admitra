# Container for the local AdMitra studio (src/server.js: web form + full kit with PNG posters).
# Carried over from the cloud build and changed for this codebase: the base image already holds the
# Chromium build that playwright 1.62.1 (pinned in package.json) expects, so posters render inside.
# The form has NO login. Publish the port to localhost only:
#   docker build -t admitra .
#   docker run --rm -p 127.0.0.1:3000:3000 -v "$PWD/outputs:/srv/outputs" admitra
# The hosted studio with access codes and plan limits runs on Cloudflare (worker/index.js) instead.
FROM mcr.microsoft.com/playwright:v1.62.1-noble
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY app/lib ./app/lib
ENV NODE_ENV=production
EXPOSE 3000
USER pwuser
CMD ["node", "src/cli.js", "serve", "--port", "3000", "--host", "0.0.0.0", "--out", "/srv/outputs"]
