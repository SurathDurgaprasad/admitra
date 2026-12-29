# Contributing to AdMitra

Thank you for helping. AdMitra is a small, free tool for local shops, so small, focused changes are best.

## The most useful help: check the Telugu

All Telugu in this project was machine-written. [NATIVE_REVIEW.md](NATIVE_REVIEW.md) lists every string
with its file, its intended English meaning and the status "needs native-speaker review". If you read
Telugu natively, open an issue or a pull request that corrects the text at its source (usually
`src/templates/phrases.js` or a sample brief) and changes the status of the rows you checked.

## Set up

```bash
npm install
npm test                      # Node's built-in test runner, no network calls
node src/cli.js studio        # the studio page and API on http://127.0.0.1:7860
```

The PNG render test needs Playwright's Chromium (`npx playwright install chromium`).

## Pull requests

- One topic per pull request, with a test when behaviour changes.
- Keep the fact guard strict: the ad must never say something the brief does not.
- Never commit an API key, a `.env` file or a real person's phone number; sample shops use `+91 90000 000XX`.
- Code that runs in the browser engine (`src/engine-files.js`) must not import Node modules or packages.
- If you add or change Telugu, run `npm run native-review` so NATIVE_REVIEW.md stays complete.

By contributing you agree that your work is released under the [MIT licence](LICENSE).
