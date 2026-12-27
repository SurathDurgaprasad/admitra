#!/usr/bin/env node
// Make an access code for a new paying customer.
//   node scripts/new-customer.mjs "Kesari Kunda Biryani" business
// Prints the code (give it to the customer once) and the SQL to run:
//   npx wrangler d1 execute admitra --remote --command "<the SQL>"
import { randomBytes, createHash, randomUUID } from "node:crypto";

const [name, plan] = process.argv.slice(2);
if (!name || !["starter", "business", "premium"].includes(plan)) {
  console.error('Usage: node scripts/new-customer.mjs "Business name" starter|business|premium');
  process.exit(1);
}
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I
const code = [...randomBytes(16)].map((b) => ALPHABET[b % 32]).join("");
const hash = createHash("sha256").update(code).digest("hex");
const id = randomUUID();
const sqlName = name.replace(/'/g, "''");
console.log(`Access code (give to the customer, not stored anywhere): ${code.match(/.{4}/g).join("-")}`);
console.log(`SQL: INSERT INTO customers (id, name, plan, code_hash) VALUES ('${id}', '${sqlName}', '${plan}', '${hash}');`);
