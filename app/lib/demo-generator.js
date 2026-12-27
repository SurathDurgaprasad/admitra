// Demo-mode generator: builds a template draft from a brief with no API call.
// Every Telugu line here was written by hand; only the owner's own words
// (business name, offer, area, timings) are slotted in as typed.
// With an API key, server/server.mjs replaces this with a fully written pack.

import { SAMPLE_BRIEF, SAMPLE_PACK } from "./sample-pack.js";

const FOODISH = new Set(["restaurant", "sweets", "retail"]);

function sameAsSample(b) {
  return ["business", "offer", "price", "tone", "language"].every((k) => b[k] === SAMPLE_BRIEF[k]);
}

function ctaFor(b) {
  if (b.category === "retail") return { te: "ఈరోజే రండి", en: "Visit us today" };
  if (FOODISH.has(b.category)) return { te: "ఇప్పుడే ఆర్డర్ చేయండి", en: "Order now" };
  return { te: "ఈరోజే బుక్ చేసుకోండి", en: "Book today" };
}

const VISUALS = {
  restaurant: ["a kitchen where nothing is ready", "a burnt pan and a smoking stove", "the food arriving, steaming"],
  sweets: ["a party table with no sweets", "a lopsided home-made cake", "the sweet box opening"],
  salon: ["a wedding invite on the table and messy hair", "a home haircut gone wrong", "the fresh look in the mirror"],
  retail: ["an empty wardrobe the day before a function", "an old outfit that no longer fits", "the new outfit, a spin in front of the mirror"],
  services: ["a job that has to be done today", "a do-it-yourself attempt going wrong", "the job done properly"],
};

function scriptFor(tone, b, name, cta, price) {
  const v = VISUALS[b.category] || VISUALS.services;
  const offerLine = `${name}: ${b.offer}. కేవలం ${price}.`;
  const offerEn = `${b.business}: ${b.offer}. Just ${price}.`;
  const viaTe = FOODISH.has(b.category) ? "నుంచి" : "తో";
  const viaEn = FOODISH.has(b.category) ? "from" : "with";
  if (tone === "family") {
    return {
      title: { te: "మీ సంతోషం, మా బాధ్యత", en: "Your happiness is our responsibility" },
      scenes: [
        ["0-5", `Family gathering at home, ${v[0]}.`, "Wide, warm light", "Child", "అమ్మా, ఈసారి స్పెషల్ ఏంటి?", "Amma, what's special this time?"],
        ["5-10", "Amma smiles and points to the door.", "Medium close-up", "Amma", `ఈసారి ${name} ${viaTe}.`, `This time, ${viaEn} ${b.business}.`],
        ["10-18", v[2] + ", everyone gathers around.", "Slow push in", "Voice-over", offerLine, offerEn],
        ["18-24", "Grandparent tries it and nods, impressed.", "Close-up on the reaction", "Grandparent", "మా రోజుల్లో కూడా ఇంత బాగుండేది కాదు!", "Even in our day it wasn't this good!"],
        ["24-30", "End card with offer and contact.", "Locked-off end card", "Voice-over", `${cta.te}: ${b.contact || "[phone number]"}`, `${cta.en}: ${b.contact || "[phone number]"}`],
      ],
    };
  }
  if (tone === "premium") {
    return {
      title: { te: "ప్రత్యేకమైన రోజులకు ప్రత్యేకమైన ఎంపిక", en: "A special choice for special days" },
      scenes: [
        ["0-6", "Slow-motion detail shots of the product or space.", "Macro, shallow focus", "Voice-over", "కొన్ని క్షణాలు ప్రత్యేకం.", "Some moments are special."],
        ["6-12", v[2] + ", calm and unhurried.", "Gimbal glide", "Voice-over", "వాటికి తగ్గట్టే అన్నీ ప్రత్యేకంగా ఉండాలి.", "Everything should be special to match them."],
        ["12-22", "The offer, presented beautifully.", "Top-down hero shot", "Voice-over", `${name}. ${b.offer}.`, `${b.business}. ${b.offer}.`],
        ["22-30", "End card with price and contact.", "Locked-off end card", "Voice-over", `కేవలం ${price}. ${cta.te}.`, `Just ${price}. ${cta.en}.`],
      ],
    };
  }
  return {
    title: { te: `${name} ఉంటే టెన్షన్ ఎందుకు?`, en: `Why worry when there's ${b.business}?` },
    scenes: [
      ["0-5", `Two friends panic: ${v[0]}.`, "Handheld, quick zoom", "Friend 1", "అరేయ్, టైం లేదు! ఇప్పుడు ఏం చేద్దాం?", "Dude, there's no time! What do we do now?"],
      ["5-10", `Friend 2 tries to do it alone: ${v[1]}.`, "Quick cuts, comic sting", "Friend 2", "నేనే చూసుకుంటా అన్నా కదా... సారీ!", "I did say I'd handle it... sorry!"],
      ["10-15", "An elder walks in, shaking their head with a smile.", "Medium shot", "Elder", `అందుకే చెప్పా, ${name}కి వెళ్ళమని!`, `That's why I told you to go to ${b.business}!`],
      ["15-24", v[2] + ".", "Hero shot, music lifts", "Voice-over", offerLine, offerEn],
      ["24-30", "Both friends relax. End card.", "Straight to camera, then end card", "Friend 1", "ఇంక టెన్షన్ లేదు!", "No more worries!"],
    ],
  };
}

const TAGS = {
  restaurant: "Food", sweets: "Sweets", salon: "Salon", retail: "Shopping", services: "Services",
};

export function generateDemoPack(b) {
  if (sameAsSample(b)) return structuredClone(SAMPLE_PACK);

  const name = b.business_te || b.business;
  const price = `₹${b.price}`;
  const cta = ctaFor(b);
  const s = scriptFor(b.tone, b, name, cta, price);
  const en = b.language === "en";
  const contact = b.contact || "[phone number]";
  const items = b.offer.split(/,|\band\b|\+/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  const city = (b.city || "Hyderabad").replace(/\s+/g, "");
  const area = (b.area || "").replace(/\s+/g, "");

  const statusTe = {
    funny: ["ఈరోజు ప్లాన్ ఏంటి? 🤔", "What's the plan today?"],
    family: ["కుటుంబంతో కలిసి ఒక మంచి రోజు ❤️", "A good day together with family"],
    premium: ["ప్రత్యేకమైన రోజులకు ప్రత్యేకమైన ఎంపిక ✨", "A special choice for special days"],
  }[b.tone];

  const pick = (te, enText) => (en ? enText : te);

  return {
    source: "template",
    concept: {
      title_te: pick(s.title.te, s.title.en),
      title_en: s.title.en,
      idea_en: `A ${b.tone === "funny" ? "comic" : b.tone === "family" ? "warm family" : "calm, premium"} ${s.scenes.length}-scene spot for ${b.business}${b.area ? " in " + b.area : ""} that ends on the offer: ${b.offer} at ${price}.`,
      why_it_works_en: "Template draft from demo mode. With the Claude API connected, this concept is written fresh for each brief.",
    },
    script: {
      duration_sec: 30,
      scenes: s.scenes.map(([seconds, visual_en, camera_en, speaker, line_te, line_en]) => ({
        seconds, visual_en, camera_en, speaker,
        line_te: pick(line_te, line_en), line_en, sound_en: "",
      })),
    },
    poster: {
      headline_te: pick(s.title.te, s.title.en),
      headline_en: s.title.en,
      subline_te: name,
      subline_en: b.business,
      items_te: items.length ? items : [b.offer],
      price: b.price,
      mrp: b.mrp,
      when_te: b.when,
      cta_te: pick(`${cta.te}: ${contact}`, `${cta.en}: ${contact}`),
    },
    captions: {
      instagram: `${pick(s.title.te, s.title.en)}\n\n${name}: ${b.offer}. ${pick("కేవలం", "Just")} ${price}.\n\n📍 ${b.area || b.city}${b.when ? " | " + b.when : ""}\n📲 ${pick(cta.te, cta.en)}: ${contact}`,
      facebook: `${pick(s.title.te, s.title.en)}\n\n${b.offer}. ${pick(`${b.mrp ? "₹" + b.mrp + " కాదు, " : ""}కేవలం ${price}.`, `${b.mrp ? "Not ₹" + b.mrp + ", " : ""}just ${price}.`)}\n\n${b.area ? b.area + ", " : ""}${b.city}${b.when ? ". " + b.when : ""}.\n${pick(cta.te, cta.en)}: ${contact}`,
      hashtags: [`#${city}${TAGS[b.category]}`, area ? `#${area}` : `#${city}`, `#${city}Offers`, "#Telugu", "#ShopLocal"],
    },
    whatsapp_status: [
      { line_te: pick(statusTe[0], statusTe[1]), line_en: statusTe[1] },
      { line_te: pick(s.title.te, s.title.en), line_en: s.title.en },
      { line_te: pick(`${b.offer}, కేవలం ${price}. ${cta.te}: ${contact}`, `${b.offer}, just ${price}. ${cta.en}: ${contact}`), line_en: `${b.offer}, just ${price}. ${cta.en}: ${contact}` },
    ],
    review_notes_en: [
      "Demo mode: the offer, timings and area appear in the words you typed. With the Claude API connected they are written into the Telugu lines.",
      ...(b.contact ? [] : ["Add a phone or WhatsApp number; the draft shows [phone number]."]),
      "Read every line once before publishing.",
    ],
  };
}
