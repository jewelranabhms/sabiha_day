/**
 * ─────────────────────────────────────────────────────────────────────────
 *  FAMILY INBOX BRIDGE — fire-and-forget
 * ─────────────────────────────────────────────────────────────────────────
 *  Every public message and donation report is mirrored into the family's
 *  Google Sheet through a tiny Google Apps Script web app
 *  (`website/integrations/sheet-inbox.gs`). The family then works from the
 *  same spreadsheet they already watch — no new dashboard to learn.
 *
 *  Rules
 *  ▸ Configured by the `SHEET_INBOX_URL` env var (the deployed script's
 *    /exec URL). When it is unset this module is a silent no-op — the
 *    website works exactly as before.
 *  ▸ It NEVER throws and never blocks a response for long (5s timeout):
 *    a broken inbox must not cost a visitor their message or report. The
 *    database row is the source of truth; the sheet is a convenience copy.
 *  ▸ On Vercel the POST is scheduled with Next's `after()` so it still runs
 *    after the HTTP response has already been sent to the visitor.
 *  ▸ The /exec URL is a secret — anyone holding it can append rows.
 *    Never commit it; keep it in Vercel → Environment Variables.
 * ─────────────────────────────────────────────────────────────────────────
 */

import { after } from 'next/server';

const TIMEOUT_MS = 5_000;

/** What may be mirrored. `kind` decides the tab inside the Apps Script. */
export type FamilyInboxItem =
  | {
      kind: 'message';
      id: string;
      name: string | null;
      category: string;
      message: string;
      anonymous: boolean;
      createdAt: string;
    }
  | {
      kind: 'donation';
      id: string;
      donorName: string | null;
      amount: number;
      method: string;
      transactionReference: string | null;
      note: string | null;
      verified: boolean;
      createdAt: string;
    };

export function familyInboxConfigured(): boolean {
  return Boolean(process.env.SHEET_INBOX_URL?.trim());
}

/** Sends one item to the Apps Script. Resolves quickly no matter what. */
export async function sendToFamilyInbox(item: FamilyInboxItem): Promise<void> {
  const url = process.env.SHEET_INBOX_URL?.trim();
  if (!url) return;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...item, receivedAt: new Date().toISOString() }),
      signal: ctrl.signal,
      cache: 'no-store',
      redirect: 'follow',
    });
  } catch (err) {
    // Silent failure is the point — the row is already in the database.
    console.warn(
      '[family-inbox] mirror failed (ignored):',
      err instanceof Error ? err.message : err,
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fire-and-forget entry point for route handlers. The HTTP response never
 * waits for the sheet; on Vercel the call survives the response via `after`.
 */
export function mirrorToFamilyInbox(item: FamilyInboxItem): void {
  if (!familyInboxConfigured()) return;
  try {
    after(() => sendToFamilyInbox(item));
  } catch {
    // `after` unavailable outside a request scope — best-effort background call.
    void sendToFamilyInbox(item);
  }
}