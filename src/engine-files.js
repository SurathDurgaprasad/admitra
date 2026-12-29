// The part of the engine that runs in a browser as well as in Node (no Node or package imports).
// The GitHub Pages build copies these files to engine/ next to the studio page, and the Node studio
// server (src/hosted/node-server.js) serves them at the same path, so the page can write ads in the
// template engine with no backend at all. Paths are relative to src/.
export const ENGINE_FILES = [
  'brief-core.js',
  'generate.js',
  'factGuard.js',
  'timing.js',
  'providers/template.js',
  'templates/phrases.js',
];
