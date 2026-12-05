'use client';

/**
 * DonationLedger — the family's public fund ledger, beautifully outlined.
 *
 * Shows the grand total, per-channel subtotals (Bkash 1 · Nagad · P2P ·
 * Bank) and every transaction (TrxID + amount + date) read live from
 * the Google Sheet via lib/sheet.ts. Filterable by channel.
 */

import { useMemo, useState } from 'react';
import { currency, site } from '@/lib/site';
import { toBnNum } from '@/lib/format';
import type { LedgerMethod, SheetLedger } from '@/lib/sheet';
import { cn } from './cn';

const METHOD_META: Record<
  LedgerMethod,
  { label: string; emoji: string; badge: string; dot: string }
> = {
  bkash1: { label: 'Bkash 1', emoji: '🩷', badge: 'bg-pink-50 text-pink-700 border-pink-200', dot: 'bg-pink-500' },
  nagad: { label: 'Nagad', emoji: '🧡', badge: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' },
  bkash23: { label: 'Bkash 2/3', emoji: '🩷', badge: 'bg-pink-50 text-pink-700 border-pink-200', dot: 'bg-pink-400' },
  p2p: { label: 'P2P', emoji: '💚', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  bank: { label: 'Bank', emoji: '🏦', badge: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500' },
};

const FILTERS: { id: LedgerMethod | 'all'; label: string }[] = [
  { id: 'all', label: 'সব' },
  { id: 'bkash1', label: 'Bkash 1' },
  { id: 'nagad', label: 'Nagad' },
  { id: 'p2p', label: 'P2P' },
  { id: 'bank', label: 'Bank' },
];

function CopyTrx({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.createElement('textarea');
      el.value = value;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      el.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button
      type="button"
      onClick={copy}
      title="TrxID কপি করুন"
      className="ml-1.5 inline-flex shrink-0 items-center rounded-full border border-line bg-white px-2 py-0.5 font-bn text-[10px] font-medium text-muted transition-colors hover:border-sage-300 hover:text-sage-700"
    >
      {copied ? '✓' : 'Copy'}
    </button>
  );
}

export function DonationLedger({ ledger, target }: { ledger: SheetLedger; target: number }) {
  const [filter, setFilter] = useState<LedgerMethod | 'all'>('all');

  const rows = useMemo(
    () => (filter === 'all' ? ledger.transactions : ledger.transactions.filter((t) => t.method === filter)),
    [ledger.transactions, filter],
  );

  const percent = target > 0 ? Math.min(100, Math.round((ledger.grandTotal / target) * 100)) : 0;
  const channels: LedgerMethod[] = ['bkash1', 'nagad', 'p2p', 'bank'];

  return (
    <div className="space-y-6">
      {/* ── grand total hero ── */}
      <div className="overflow-hidden rounded-[2rem] border border-sage-200 bg-gradient-to-br from-sage-50 via-white to-cream shadow-soft">
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-bn text-xs font-semibold uppercase tracking-[0.18em] text-sage-600">
                সর্বমোট অনুদান সংগ্রহ · Total Collected
              </p>
              <p className="mt-2 font-bn text-4xl font-bold tracking-tight text-ink sm:text-5xl">
                {currency(ledger.grandTotal)}
              </p>
              <p className="mt-2 font-bn text-sm text-muted">
                লক্ষ্য {currency(target)} · <span className="font-semibold text-sage-700">{toBnNum(percent)}%</span> পূরণ
              </p>
            </div>
            <a
              href={site.donation.transparencyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-sage-300 bg-white px-4 py-2 font-bn text-sm font-medium text-sage-700 shadow-sm transition-all hover:border-sage-400 hover:text-sage-800"
            >
              📊 Google Sheet-এ দেখুন ↗
            </a>
          </div>

          {/* progress */}
          <div className="mt-6 h-3 w-full overflow-hidden rounded-full bg-white ring-1 ring-line/60">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sage-400 via-sage-500 to-sage-600 transition-all duration-700"
              style={{ width: `${Math.max(2, percent)}%` }}
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>

          {/* channel cards */}
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {channels.map((m) => {
              const meta = METHOD_META[m];
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilter((f) => (f === m ? 'all' : m))}
                  className={cn(
                    'rounded-3xl border bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-soft',
                    filter === m ? 'border-sage-400 ring-2 ring-sage-100' : 'border-line/70',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 rounded-full', meta.dot)} aria-hidden />
                    <span className="font-bn text-xs font-semibold text-ink">
                      {meta.emoji} {meta.label}
                    </span>
                  </div>
                  <p className="mt-2 font-bn text-lg font-bold text-sage-800 tabular-nums">
                    {currency(ledger.totals[m])}
                  </p>
                  <p className="mt-0.5 font-bn text-[11px] text-faint">
                    {toBnNum(ledger.counts[m])} টি লেনদেন
                  </p>
                </button>
              );
            })}
          </div>

          <p className="mt-5 font-bn text-[11px] leading-relaxed text-faint">
            🔒 দাতার গোপনীয়তা রক্ষায় ফোন নম্বর প্রকাশ করা হয়নি। কোনো প্রশ্ন থাকলে পরিবারকে WhatsApp-এ জানান।
          </p>
        </div>
      </div>

      {/* ── filter chips ── */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn(
              'rounded-full border px-4 py-1.5 font-bn text-xs font-medium transition-all',
              filter === f.id
                ? 'border-sage-500 bg-sage-600 text-white shadow-sm'
                : 'border-line bg-white text-muted hover:border-sage-300 hover:text-sage-700',
            )}
          >
            {f.label}
            {f.id !== 'all' && (
              <span className="ml-1.5 opacity-70">({toBnNum(ledger.counts[f.id as LedgerMethod])})</span>
            )}
          </button>
        ))}
        <span className="ml-auto font-bn text-xs text-faint">
          {toBnNum(rows.length)} টি লেনদেন
        </span>
      </div>

      {/* ── transaction table ── */}
      <div className="overflow-hidden rounded-[2rem] border border-line/70 bg-white shadow-soft">
        <div className="max-h-[32rem] overflow-auto">
          <table className="w-full text-left">
            <thead className="sticky top-0 z-10 bg-sage-50/95 backdrop-blur">
              <tr className="border-b border-line/70">
                <th className="px-4 py-3 font-bn text-[11px] font-semibold uppercase tracking-[0.12em] text-muted sm:px-6">
                  মাধ্যম
                </th>
                <th className="px-4 py-3 font-bn text-[11px] font-semibold uppercase tracking-[0.12em] text-muted sm:px-6">
                  TrxID / বিবরণ
                </th>
                <th className="hidden px-4 py-3 font-bn text-[11px] font-semibold uppercase tracking-[0.12em] text-muted sm:table-cell sm:px-6">
                  তারিখ
                </th>
                <th className="px-4 py-3 text-right font-bn text-[11px] font-semibold uppercase tracking-[0.12em] text-muted sm:px-6">
                  পরিমাণ
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t, i) => {
                const meta = METHOD_META[t.method];
                return (
                  <tr
                    key={t.id}
                    className={cn(
                      'border-b border-line/40 transition-colors hover:bg-sage-50/50',
                      i === rows.length - 1 && 'border-b-0',
                    )}
                  >
                    <td className="whitespace-nowrap px-4 py-3 sm:px-6">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-bn text-[11px] font-semibold',
                          meta.badge,
                        )}
                      >
                        <span aria-hidden>{meta.emoji}</span> {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 sm:px-6">
                      {t.trxId ? (
                        <span className="inline-flex items-center font-mono text-xs tracking-tight text-ink sm:text-sm">
                          {t.trxId}
                          <CopyTrx value={t.trxId} />
                        </span>
                      ) : (
                        <span className="font-bn text-sm text-ink">{t.note ?? '—'}</span>
                      )}
                      {t.trxId && t.note && t.method === 'bank' && (
                        <span className="block font-bn text-[11px] text-faint">{t.note}</span>
                      )}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 font-bn text-xs text-muted sm:table-cell sm:px-6">
                      {t.date ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bn text-sm font-bold text-sage-800 tabular-nums sm:px-6">
                      {currency(t.amount)}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center font-bn text-sm text-faint">
                    এই মাধ্যমে এখনো কোনো লেনদেন নেই।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
