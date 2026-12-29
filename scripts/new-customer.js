#!/usr/bin/env node
// Make an access code for a new paying customer of the hosted studio (carried over from the cloud build).
//   node scripts/new-customer.js "Shop name" starter|business|premium
// Prints the code (give it to the customer once; it is not stored) and the SQL to add them:
//   npx wrangler@4 d1 execute admitra --remote --command "<the SQL>"
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeAccessCode, normalizeCode, sha256Hex, customerInsertSql } from '../src/hosted/access.js';
import { PLAN_IDS } from '../app/lib/plans.js';

export async function newCustomer(name, plan) {
  if (!name || !PLAN_IDS.includes(plan)) throw new Error(`Usage: node scripts/new-customer.js "Business name" ${PLAN_IDS.join('|')}`);
  const code = makeAccessCode();
  const sql = customerInsertSql({ id: randomUUID(), name, plan, codeHash: await sha256Hex(normalizeCode(code)) });
  return { code, sql };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const { code, sql } = await newCustomer(...process.argv.slice(2));
    console.log(`Access code (give to the customer, not stored anywhere): ${code}`);
    console.log(`SQL: ${sql}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
