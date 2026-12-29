// Access codes and monthly usage for the hosted studio (ported from the cloud build's Worker).
// Pure helpers plus a usage store over a Cloudflare D1 binding (migrations/0001_init.sql).
// Only the SHA-256 of an access code is ever stored. Works in Workers and Node 20+ (Web Crypto).

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I
export const CODE_LENGTH = 16;
export const ALL = '_all'; // customer id of the site-wide daily counter

/** Strips spaces and dashes and upper-cases, so "abcd-efgh ..." and "ABCDEFGH..." match. */
export const normalizeCode = (code) => String(code ?? '').replace(/[\s-]/g, '').toUpperCase();

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** A new random access code, grouped in fours for reading out: ABCD-EFGH-JKLM-NPQR. */
export function makeAccessCode(randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const code = [...randomBytes(CODE_LENGTH)].map((b) => ALPHABET[b % ALPHABET.length]).join('');
  return code.match(/.{4}/g).join('-');
}

/** Months and days follow India time, so a plan resets at midnight IST on the 1st. */
export function periods(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600_000).toISOString();
  return { month: ist.slice(0, 7), day: ist.slice(0, 10) };
}

/**
 * Usage store over a D1 database. The same interface is used by the tests (over node:sqlite).
 *   findCustomer(codeHash) -> { id, name, plan } | null   (active customers only)
 *   take(customerId, period, limit) -> boolean   adds one only while under the limit
 *   giveBack(customerId, period)                 undoes a take (failed or declined pack)
 *   used(customerId, period) -> number
 *   logGeneration({ customerId, provider, model, inputTokens, outputTokens })
 */
export function d1Usage(db) {
  return {
    async findCustomer(codeHash) {
      return (await db.prepare('SELECT id, name, plan FROM customers WHERE code_hash = ? AND active = 1').bind(codeHash).first()) ?? null;
    },
    async take(customerId, period, limit) {
      const row = await db
        .prepare(
          `INSERT INTO usage (customer_id, period, generations) VALUES (?1, ?2, 1)
           ON CONFLICT (customer_id, period) DO UPDATE SET generations = generations + 1 WHERE generations < ?3
           RETURNING generations`,
        )
        .bind(customerId, period, limit)
        .first();
      return Boolean(row);
    },
    async giveBack(customerId, period) {
      await db.prepare('UPDATE usage SET generations = generations - 1 WHERE customer_id = ? AND period = ? AND generations > 0').bind(customerId, period).run();
    },
    async used(customerId, period) {
      const row = await db.prepare('SELECT generations FROM usage WHERE customer_id = ? AND period = ?').bind(customerId, period).first();
      return row?.generations ?? 0;
    },
    async logGeneration({ customerId, provider, model, inputTokens, outputTokens }) {
      await db
        .prepare('INSERT INTO generations (customer_id, model, input_tokens, output_tokens) VALUES (?, ?, ?, ?)')
        .bind(customerId, model ? `${provider}:${model}` : provider, inputTokens ?? null, outputTokens ?? null)
        .run();
    },
  };
}

/** The SQL a new customer needs, with the name quoted for SQLite. */
export function customerInsertSql({ id, name, plan, codeHash }) {
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
  return `INSERT INTO customers (id, name, plan, code_hash) VALUES (${q(id)}, ${q(name)}, ${q(plan)}, ${q(codeHash)});`;
}
