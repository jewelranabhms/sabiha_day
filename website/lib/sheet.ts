/**
 * ─────────────────────────────────────────────────────────────────────────
 *  FAMILY TRANSPARENCY SHEET BRIDGE — full ledger reader
 * ─────────────────────────────────────────────────────────────────────────
 *  The family keeps the real fund ledger in a PUBLIC Google Sheet
 *  (site.donation.transparencyUrl). This module reads that sheet through
 *  its CSV export (`…/export?format=csv`) — at most once every 300
 *  seconds — and parses the whole ledger:
 *
 *    · Bkash 1  (01600007085)  — cols A-D:  date | TrxID | amount | date
 *    · Nagad                  — cols E-F:  TrxID | amount
 *    · Bkash 2 & 3            — cols H-J:  TrxID | amount | date (may be empty)
 *    · P2P (person-to-person) — cols M-P:  total | donor | amount | date
 *    · Bank                   — col Q:     "tr id: … | ৳50,000"
 *
 *  `getSheetLedger()` returns channel subtotals + every transaction
 *  (TrxID, amount, date, method) for the beautiful /donate ledger table.
 *  `getSheetFund()` is kept for the fund bar: its `totalWithdrawn` is the
 *  grand total collected (sum of all channel subtotals).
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

export type LedgerMethod = 'bkash1' | 'nagad' | 'bkash23' | 'p2p' | 'bank';

export interface SheetTransaction {
  /** Stable key for React lists. */
  id: string;
  method: LedgerMethod;
  /** Human label, e.g. "Bkash 1", "Nagad", "P2P", "Bank". */
  methodLabel: string;
  /** Transaction ID (TrxID) — empty for P2P/bank rows without one. */
  trxId: string | null;
  amount: number;
  /** Raw date string from the sheet, or null. */
  date: string | null;
  /** Donor / description (P2P rows) or bank details. */
  note: string | null;
}

export interface SheetLedger {
  /** Grand total collected across all channels. */
  grandTotal: number;
  /** Per-channel subtotals (computed from the transaction rows). */
  totals: Record<LedgerMethod, number>;
  /** Per-channel transaction counts. */
  counts: Record<LedgerMethod, number>;
  /** All transactions, newest first (sheet order is newest-first already). */
  transactions: SheetTransaction[];
  /** Epoch ms of the fetch that produced this snapshot. */
  fetchedAt: number;
}

export interface SheetFund {
  /** Grand total collected — drives the fund bar. Null when unreadable. */
  totalWithdrawn: number | null;
  /** Epoch ms of the fetch that produced this snapshot. */
  fetchedAt: number;
}

interface CacheEntry {
  at: number;
  /** Last snapshot served (may be null, may be stale-but-honest lastGood). */
  value: SheetLedger | null;
  retryIn: number;
}

let cache: CacheEntry | null = null;
let lastGood: SheetLedger | null = null;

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

const cell = (row: string[], i: number) => (row[i] ?? '').replace(/﻿/g, '').trim();

/** A TrxID looks like DK909VCF8K / 76E37BOR / DL198XXVGN (alphanumeric, 8+). */
function looksLikeTrxId(s: string): boolean {
  return /^[A-Za-z0-9]{8,}$/.test(s.trim());
}

/**
 * Parse the family's ledger layout into transactions + subtotals.
 *
 * Column map (0-based):
 *   Bkash 1 : A=date, B=TrxID, C=amount, D=date
 *   Nagad   : E=TrxID, F=amount
 *   Bkash 2/3: H=TrxID, I=amount, J=date
 *   P2P     : M=running total (ignored), N=donor, O=amount, P=date
 *   Bank    : Q="tr id: 9626… | ৳50,000"
 *
 * Header rows (title, subtotal labels) are skipped because their amount
 * cells don't pair with a TrxID / donor name in the transaction columns.
 */
function parseLedger(rows: string[][]): SheetLedger | null {
  const transactions: SheetTransaction[] = [];
  const totals: Record<LedgerMethod, number> = { bkash1: 0, nagad: 0, bkash23: 0, p2p: 0, bank: 0 };
  const counts: Record<LedgerMethod, number> = { bkash1: 0, nagad: 0, bkash23: 0, p2p: 0, bank: 0 };

  const push = (t: SheetTransaction) => {
    transactions.push(t);
    totals[t.method] += t.amount;
    counts[t.method] += 1;
  };

  for (const row of rows) {
    // ── Bkash 1: B=TrxID, C=amount, A/D=date ──
    const bTrx = cell(row, 1);
    const bAmt = toAmount(cell(row, 2));
    if (looksLikeTrxId(bTrx) && bAmt !== null && bAmt > 0) {
      push({
        id: `bkash1-${bTrx}`,
        method: 'bkash1',
        methodLabel: 'Bkash 1',
        trxId: bTrx,
        amount: bAmt,
        date: cell(row, 0) || cell(row, 3) || null,
        note: null,
      });
    }

    // ── Nagad: E=TrxID, F=amount ──
    const nTrx = cell(row, 4);
    const nAmt = toAmount(cell(row, 5));
    if (looksLikeTrxId(nTrx) && nAmt !== null && nAmt > 0) {
      push({
        id: `nagad-${nTrx}`,
        method: 'nagad',
        methodLabel: 'Nagad',
        trxId: nTrx,
        amount: nAmt,
        date: cell(row, 6) || null,
        note: null,
      });
    }

    // ── Bkash 2 & 3: H=TrxID, I=amount, J=date ──
    const kTrx = cell(row, 7);
    const kAmt = toAmount(cell(row, 8));
    if (looksLikeTrxId(kTrx) && kAmt !== null && kAmt > 0) {
      push({
        id: `bkash23-${kTrx}`,
        method: 'bkash23',
        methodLabel: 'Bkash 2/3',
        trxId: kTrx,
        amount: kAmt,
        date: cell(row, 9) || null,
        note: null,
      });
    }

    // ── P2P: N=donor, O=amount, P=date (M is a repeated running total) ──
    const pDonor = cell(row, 13);
    const pAmt = toAmount(cell(row, 14));
    if (pDonor && pAmt !== null && pAmt > 0 && !pDonor.includes('মোট') && !pDonor.includes('Subtotal')) {
      push({
        id: `p2p-${transactions.length}-${pDonor.slice(0, 12)}`,
        method: 'p2p',
        methodLabel: 'P2P',
        trxId: null,
        amount: pAmt,
        date: cell(row, 15) || null,
        note: pDonor,
      });
    }

    // ── Bank: Q="tr id: 9626… | ৳50,000" ──
    const bankCell = cell(row, 16);
    if (bankCell && /tr\s*id/i.test(bankCell)) {
      const bAmt2 = toAmount(bankCell);
      const trMatch = bankCell.match(/tr\s*id:\s*([A-Za-z0-9]+)/i);
      if (bAmt2 !== null && bAmt2 > 0) {
        push({
          id: `bank-${trMatch?.[1] ?? transactions.length}`,
          method: 'bank',
          methodLabel: 'Bank',
          trxId: trMatch?.[1] ?? null,
          amount: bAmt2,
          date: cell(row, 15) || null,
          note: bankCell,
        });
      }
    }
  }

  if (transactions.length === 0) return null;

  const grandTotal = totals.bkash1 + totals.nagad + totals.bkash23 + totals.p2p + totals.bank;
  return { grandTotal, totals, counts, transactions, fetchedAt: Date.now() };
}

async function fetchSheetLedger(): Promise<SheetLedger | null> {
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
    return parseLedger(rows);
  } catch {
    return null; // offline, 404, timeout, non-CSV — all fine, we have a fallback
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The full ledger snapshot, cached for 300s (60s after a failure).
 *
 * While the sheet is unreachable the last good snapshot keeps being served
 * — with its original `fetchedAt`, so the sync line on the page stays
 * honest about how old the numbers are.
 */
export async function getSheetLedger(): Promise<SheetLedger | null> {
  const now = Date.now();
  if (cache && now - cache.at < cache.retryIn) return cache.value;

  const fresh = await fetchSheetLedger();
  if (fresh) {
    lastGood = fresh;
    cache = { at: now, value: fresh, retryIn: POLL_MS };
    return fresh;
  }
  // failed — keep the last good value (if any) but retry sooner
  cache = { at: now, value: lastGood, retryIn: FAIL_RETRY_MS };
  return lastGood;
}

/**
 * Fund-bar view of the ledger. `totalWithdrawn` is the grand total
 * collected across every channel — the number the public bar shows.
 */
export async function getSheetFund(): Promise<SheetFund | null> {
  const ledger = await getSheetLedger();
  if (!ledger) return null;
  return { totalWithdrawn: ledger.grandTotal, fetchedAt: ledger.fetchedAt };
}

/** Test helper: forget the cache (used by the dev seed reset script). */
export function resetSheetCache(): void {
  cache = null;
  lastGood = null;
}
