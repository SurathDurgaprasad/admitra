import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanBrief, briefProblems, buildRequest, PACK_SCHEMA } from "../app/lib/prompts.js";
import { generateDemoPack } from "../app/lib/demo-generator.js";
import { SAMPLE_BRIEF, SAMPLE_PACK } from "../app/lib/sample-pack.js";

function matches(schema, value, at = "pack") {
  if (schema.type === "object") {
    assert.equal(typeof value, "object", at);
    for (const k of schema.required) assert.ok(k in value, `${at}.${k} missing`);
    for (const [k, s] of Object.entries(schema.properties)) matches(s, value[k], `${at}.${k}`);
  } else if (schema.type === "array") {
    assert.ok(Array.isArray(value), `${at} not an array`);
    value.forEach((v, i) => matches(schema.items, v, `${at}[${i}]`));
  } else if (schema.type === "integer") assert.ok(Number.isInteger(value), at);
  else assert.equal(typeof value, "string", at);
}

test("sample pack matches the API schema", () => matches(PACK_SCHEMA, SAMPLE_PACK));

test("sample brief returns the hand-written pack", () => {
  assert.equal(generateDemoPack(cleanBrief(SAMPLE_BRIEF)).source, "sample");
});

for (const tone of ["funny", "family", "premium"]) for (const language of ["te", "te-en", "en"]) for (const category of ["restaurant", "salon", "retail"]) {
  test(`template pack ${tone}/${language}/${category} matches the schema`, () => {
    const b = cleanBrief({ business: "Glow Studio", category, offer: "Bridal makeup, hair and saree draping", price: "4,999", tone, language });
    const p = generateDemoPack(b);
    matches(PACK_SCHEMA, p);
    assert.ok(p.captions.instagram.includes("₹4,999"));
    assert.ok(p.poster.cta_te.includes("[phone number]"));
  });
}

test("brief is bounded and validated", () => {
  const b = cleanBrief({ business: "x".repeat(500), price: "₹1,299 only", tone: "nope" });
  assert.equal(b.business.length, 60);
  assert.equal(b.price, "1,299");
  assert.equal(b.tone, "funny");
  assert.deepEqual(briefProblems(b), ["Describe the offer in a line."]);
});

test("request uses structured output", () => {
  const r = buildRequest(cleanBrief(SAMPLE_BRIEF));
  assert.equal(r.output_config.format.type, "json_schema");
  assert.ok(r.messages[0].content.includes("<brief>"));
});
