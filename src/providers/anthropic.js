// Optional LLM provider using the official Anthropic SDK. Off by default; enabled with
// --provider anthropic (or ADMITRA_PROVIDER=anthropic) plus ANTHROPIC_API_KEY.
// Its output is never trusted: generate.js validates the shape and runs the fact guard.
// Tests inject a fake `client`, so no test ever reaches the network.

export const DEFAULT_MODEL = 'claude-opus-5-5';

const SYSTEM = `You write short Telugu ad copy for small local businesses in Andhra Pradesh and Telangana.
Hard rules:
- Use ONLY the facts, offer, audience, call to action and phone number given in the brief. Never add prices, numbers, percentages, discounts, "free", "best", "No.1", guarantees, awards or any other claim that the brief does not state.
- Every Telugu line needs a faithful plain-English meaning in "en".
- Keep lines short enough to read aloud in the scene duration given.
- Reply with one JSON object only, no prose.`;

function buildPrompt(brief, plan) {
  const b = {
    business_name: brief.businessName,
    offer: brief.offer,
    audience: brief.audience,
    call_to_action: brief.cta,
    phone: brief.phone,
    tone: brief.tone,
    facts: brief.facts,
  };
  const scenes = plan.map((p) => ({ index: p.index, type: p.type, factIndex: p.factIndex, durationSec: p.durationSec }));
  return `Brief (each field has "en" and "te"):\n${JSON.stringify(b, null, 2)}\n\nScenes to write, in order:\n${JSON.stringify(scenes)}\n\nReturn JSON with exactly this shape:
{"scenes":[{"index":0,"visual":"English shot description","voiceover":{"te":"...","en":"..."},"onscreen":{"te":"...","en":"..."}}],
 "captions":{"instagram":{"te":"...","en":"..."},"facebook":{"te":"...","en":"..."}},
 "whatsapp":[{"te":"...","en":"..."}]}
Write one scenes entry per scene above and 3 to 5 whatsapp lines under 200 characters each. Do not write hashtags.`;
}

export function parseJsonText(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : text).trim();
  try {
    return JSON.parse(body);
  } catch {
    throw new Error('Anthropic provider: response was not valid JSON');
  }
}

export class AnthropicProvider {
  constructor({ apiKey, model = DEFAULT_MODEL, client } = {}) {
    if (!apiKey && !client) throw new Error('AnthropicProvider needs ANTHROPIC_API_KEY');
    this.name = 'anthropic';
    this.model = model;
    this.apiKey = apiKey;
    this.client = client;
  }

  async getClient() {
    if (!this.client) {
      const { default: Anthropic } = await import('@anthropic-ai/sdk');
      this.client = new Anthropic({ apiKey: this.apiKey });
    }
    return this.client;
  }

  async generateCopy(brief, plan) {
    const client = await this.getClient();
    const response = await client.beta.messages.create({
      model: this.model,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      system: SYSTEM,
      messages: [{ role: 'user', content: buildPrompt(brief, plan) }],
    });
    this.lastUsage = response.usage ?? null; // token counts, for cost tracking in the hosted studio
    if (response.stop_reason === 'refusal') throw new Error('Anthropic provider: the model refused this request');
    const text = (response.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    return parseJsonText(text);
  }
}
