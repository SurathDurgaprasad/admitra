// Provider registry. A provider implements:
//   name: string
//   generateCopy(brief, plan) -> Promise<{ scenes, captions, whatsapp }>
import { TemplateProvider } from './template.js';
import { AnthropicProvider, DEFAULT_MODEL } from './anthropic.js';

export { TemplateProvider, AnthropicProvider };

export function getProvider({ name, env = process.env, client } = {}) {
  const chosen = (name || env.ADMITRA_PROVIDER || 'template').toLowerCase();
  if (chosen === 'template') return new TemplateProvider();
  if (chosen === 'anthropic') {
    if (!env.ANTHROPIC_API_KEY) throw new Error('The anthropic provider needs the ANTHROPIC_API_KEY environment variable (see .env.example).');
    return new AnthropicProvider({ apiKey: env.ANTHROPIC_API_KEY, model: env.ADMITRA_MODEL || DEFAULT_MODEL, client });
  }
  throw new Error(`Unknown provider "${chosen}". Use "template" or "anthropic".`);
}
