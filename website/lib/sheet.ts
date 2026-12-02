/**
 * ─────────────────────────────────────────────────────────────────────────
 *  FAMILY TRANSPARENCY SHEET BRIDGE
 * ─────────────────────────────────────────────────────────────────────────
 *  The family keeps the real fund ledger in a PUBLIC Google Sheet. This
 *  module reads that sheet through its CSV export
 *  (`…/export?format=csv`) — at most once every 300 seconds — and extracts
 *  the value written next to the **"মোট উত্তোলন"** ("total withdrawn")
 *  label. That value drives the public fund bar (lib/queries.ts →
 *  fundSummary). When the sheet cannot be read, the caller falls back to
 *  the sum of verified donations in the database.
 *
 *  ▸ The sheet must be shared as "Anyone with the link → Viewer".
 *  ▸ Where to point it:
 *      · `SHEET_CSV_URL` (env) — an exact CSV export URL; wins over everything
 *      · otherwise the CSV URL is derived from `site.donation.transparencyUrl`
 *  ▸ On serverless (Vercel) the cache is per instance: every warm lambda
 *    polls at most once per 5 minutes — far inside Google's rate limits.
 *  ▸ Every failure is silent by design: a broken sheet link must never
 *    break the donate page — the verified-donation fallback takes over.
 * ─────────────────────────────────────────────────────────────────────────
 */

import { site } from './site';

/** Never poll the sheet more often than this. */
const POLL_MS = 300_000; // 300s
/** When a poll fails, retry sooner so a one-off blip recovers quickly. */
const FAIL_RETRY_MS = 60_000;
const FETCH_TIMEOUT_MS = 8_000;

export interface SheetFund {
  /** Value of the "মোট উত্তোলন" label — null when the sheet had no such row. */
  totalWithdrawn: number | null;
  /** Epoch ms of the fetch that produced this snapshot. */
  fetchedAt: number;
}

interface CacheEntry {
  at: number;
  /** Last snapshot served (may be null, may be stale-but-honest lastGood). */
  value: SheetFund | null;
  retryIn: number;
}

let cache: CacheEntry | null = null;
let lastGood: SheetFund | null = null;

/** The CSV export URL to poll, or null when no sheet is configured. */
export function sheetCsvUrl(): string | null {
  const explicit = process.env.SHEET_CSV_URL?.trim();
  if (explicit) return explicit;

  const base = site.donation.transparencyUrl?.trim();
  if (!base) return null;
  const m = base.match(/\/spreadsheets\/d\/([A-Za-z0-9\-_]+)/);
  if (!m) return null; // not a spreadsheet link — nothing to poll
  const gid = base.match(/[?&#]gid=(\d+)/);
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid[1]}` : ''}`;
}

/* ── tiny CSV reader (Google's export is simple: commas, quotes, \n) ────── */

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

/** "৳১,২৫,০০০" / "125000" / "৳ 125,000" → 125000. Anything else → null. */
function toAmount(raw: string): number | null {
  const s = String(raw ?? '')
    .replace(/[৳$৹,;\s]/g, '')
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
  const m = s.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** Finds the first row whose cell contains `label`, then the amount near it. */
function findLabelValue(rows: string[][], label: string): number | null {
  for (const row of rows) {
    for (let i = 0; i < row.length; i++) {
      const cell = row[i].replace(/\uFEFF/g, '').replace(/\s+/g, ' ').trim();
      if (!cell.includes(label)) continue;
      // amount in a following cell of the same row …
      for (let j = i + 1; j < row.length; j++) {
        const v = toAmount(row[j]);
        if (v !== null) return v;
      }
      // … or "মোট উত্তোলন: 125000" written in the same cell
      const idx = cell.indexOf(label);
      const v = toAmount(cell.slice(idx + label.length));
      if (v !== null) return v;
    }
  }
  return null;
}

async function fetchSheetFund(): Promise<SheetFund | null> {
  const url = sheetCsvUrl();
  if (!url) return null;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: 'no-store',
      redirect: 'follow',
      headers: { 'User-Agent': 'sabiha-journey/1.0 (+fund transparency)' },
    });
    if (!res.ok) return null;
    const rows = parseCsv(await res.text());
    return { totalWithdrawn: findLabelValue(rows, 'মোট উত্তোলন'), fetchedAt: Date.now() };
  } catch {
    return null; // offline, 404, timeout, non-CSV — all fine, we have a fallback
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The sheet snapshot, cached for 300s (60s after a failure).
 *
 * While the sheet is unreachable the last good snapshot keeps being served
 * — with its original `fetchedAt`, so the sync line on the page stays
 * honest about how old the number is.
 */
export async function getSheetFund(): Promise<SheetFund | null> {
  const now = Date.now();
  if (cache && now - cache.at < cache.retryIn) return cache.value;

  const fresh = await fetchSheetFund();
  if (fresh) {
    lastGood = fresh;
    cache = { at: now, value: fresh, retryIn: POLL_MS };
    return fresh;
  }
  // failed — keep the last good value (if any) but retry sooner
  cache = { at: now, value: lastGood, retryIn: FAIL_RETRY_MS };
  return lastGood;
}

/** Test helper: forget the cache (used by the dev seed reset script). */
export function resetSheetCache(): void {
  cache = null;
  lastGood = null;
}