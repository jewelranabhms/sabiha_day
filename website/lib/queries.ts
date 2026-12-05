
import { db } from './db';
import { site } from './site';
import { getSheetFund, getSheetLedger, type SheetLedger } from './sheet';
import { agoBn } from './format';
import type {
  Donation, Dua, Message, Profile, TreatmentEvent, Update,
} from './db/types';

/* ─────────────────────────── public site ─────────────────────────────── */

export async function getProfile(): Promise<Profile | null> {
  const rows = await db().all('sabiha_profile');
  return rows[0] ?? null;
}

export async function approvedMessages(limit = 24): Promise<Message[]> {
  const rows = await db().all('messages');
  return rows
    .filter((m) => m.status === 'approved')
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, limit);
}

export async function messageCount(): Promise<number> {
  const rows = await db().all('messages');
  return rows.filter((m) => m.status === 'approved').length;
}

export async function pendingMessages(): Promise<Message[]> {
  const rows = await db().all('messages');
  return rows
    .filter((m) => m.status === 'pending')
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function randomApprovedMessage(excludeId?: string): Promise<Message | null> {
  const rows = await approvedMessages(1000);
  const pool = excludeId && rows.length > 1 ? rows.filter((r) => r.id !== excludeId) : rows;
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export async function publishedUpdates(limit = 20): Promise<Update[]> {
  const rows = await db().all('updates');
  return rows
    .filter((u) => u.published)
    .sort((a, b) => ((a.publishedAt ?? a.createdAt) < (b.publishedAt ?? b.createdAt) ? 1 : -1))
    .slice(0, limit);
}

export async function latestUpdate(): Promise<Update | null> {
  return (await publishedUpdates(1))[0] ?? null;
}

export async function publicTreatmentEvents(): Promise<TreatmentEvent[]> {
  const rows = await db().all('treatment_events');
  return rows
    .filter((e) => e.visibility === 'public')
    .sort((a, b) => (a.eventDate < b.eventDate ? -1 : 1));
}

/**
 * The public fund numbers.
 *
 * Primary source: the family's transparency Google Sheet — the value next
 * to the "মোট উত্তোলন" label, polled at most every 300s (lib/sheet.ts).
 * Fallback: the sum of verified donations in the database, exactly as
 * before. `syncNote` is a ready-to-render Bangla status line so the client
 * component never has to compute a relative time itself (no hydration drift).
 */
export async function fundSummary() {
  const [donations, goalRows, sheet] = await Promise.all([
    db().all('donations'),
    db().all('fund_goal'),
    getSheetFund(),
  ]);
  const verified = (donations as Donation[]).filter((d) => d.verified);
  const verifiedSum = verified.reduce((sum, d) => sum + Number(d.amount || 0), 0);

  const fromSheet = sheet?.totalWithdrawn ?? null;
  const received = fromSheet !== null ? fromSheet : verifiedSum;
  const target = Number(goalRows[0]?.target || site.donation.defaultTarget);

  return {
    received,
    target,
    label: goalRows[0]?.label || site.donation.fundLabel,
    donors: verified.length,
    percent: target > 0 ? Math.min(100, Math.round((received / target) * 100)) : 0,
    /** 'sheet' → the family ledger drives the bar; 'donations' → verified rows. */
    source: (fromSheet !== null ? 'sheet' : 'donations') as 'sheet' | 'donations',
    /** Sync status line for the fund card — computed on the server, stable across renders. */
    syncNote:
      fromSheet !== null && sheet
        ? `পরিবারের স্বচ্ছতা শিট থেকে হালনাগাদ · শেষ সিঙ্ক ${agoBn(sheet.fetchedAt)}`
        : 'এখন সাইটের যাচাইকৃত donation হিসাব দেখানো হচ্ছে — শিট সিঙ্ক হলে হিসাবটি নিজেই হালনাগাদ হবে।',
  };
}

/**
 * The full donation ledger from the family's Google Sheet (Bkash 1,
 * Nagad, Bkash 2/3, P2P, Bank) — every TrxID + amount, for the /donate
 * ledger table. Null when the sheet can't be read (caller falls back
 * to verified donations / hides the table).
 */
export async function getDonationLedger(): Promise<SheetLedger | null> {
  return getSheetLedger();
}

/* ─────────────────────────── private app ─────────────────────────────── */

export async function duasByCategory(category: string): Promise<Dua[]> {
  const rows = await db().all('duas');
  return rows
    .filter((d) => d.category === category)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * The Easter egg: when a journal entry sounds like a hard day the app does
 * NOT give medical advice. It offers one gentle line, then a kind message
 * sent by someone else.
 */
export function detectHardDay(text: string): boolean {
  const t = text.toLowerCase();
  return site.hardDayResponse.triggerWords.some((w) => t.includes(w.toLowerCase()));
}

/* ─────────────────────────── admin stats ─────────────────────────────── */

export async function adminStats() {
  const [messages, updates, donations, pending, events] = await Promise.all([
    db().all('messages'),
    db().all('updates'),
    db().all('donations'),
    pendingMessages(),
    db().all('treatment_events'),
  ]);
  return {
    messages: (messages as Message[]).filter((m) => m.status === 'approved').length,
    pending: pending.length,
    updates: (updates as Update[]).filter((u) => u.published).length,
    events: events.length,
    donations: (donations as Donation[])
      .filter((d) => d.verified)
      .reduce((s, d) => s + Number(d.amount || 0), 0),
    unverifiedDonations: (donations as Donation[]).filter((d) => !d.verified).length,
  };
}
