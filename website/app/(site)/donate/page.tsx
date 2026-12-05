import type { Metadata } from 'next';
import { Container, Eyebrow, Heading, Lead, Leaf } from '@/components/ui';
import { DonateStrip } from '@/components/DonateStrip';
import { DonationLedger } from '@/components/DonationLedger';
import { fundSummary, getDonationLedger } from '@/lib/queries';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'পাশে থাকুন · Help Sabiha',
  description: 'সাবিহার চিকিৎসায় পাশে থাকুন। bKash ও Nagad — এবং public শিটে সম্পূর্ণ স্বচ্ছ হিসাব।',
};

export const dynamic = 'force-dynamic';

export default async function DonatePage() {
  const [fund, ledger] = await Promise.all([fundSummary(), getDonationLedger()]);

  return (
    <div className="py-14 sm:py-8">
      <Container className="max-w-2xl text-center">
        <Eyebrow>Help Sabiha</Eyebrow>
        <Heading as="h1" className="mt-3">আপনার সহযোগিতা, তার সাহস</Heading>
        <Lead className="mx-auto mt-3 max-w-lg">
          চিকিৎসা দীর্ঘ হতে পারে। কিন্তু কেউ একা হলে সেটা আরও কঠিন হয়ে যায়।
        </Lead>
        <Leaf className="mt-8" />
      </Container>

      <div className="-mt-4">
        <DonateStrip fund={fund} />
      </div>

      {/* beautiful TrxID + amount ledger from the family's Google Sheet */}
      {ledger ? (
        <Container className="max-w-4xl pt-12 pb-14">
          <DonationLedger ledger={ledger} target={fund.target} />
        </Container>
      ) : (
        <Container className="max-w-4xl pt-12 pb-14">
          <div className="rounded-3xl border border-line/70 bg-sage-50/70 p-8 sm:p-10 shadow-soft text-center">
            <span className="text-2xl mb-4 inline-block" aria-hidden>⚠️</span>
            <h2 className="font-bn text-base font-semibold text-ink">লিডগার লোড করা যাচ্ছে না</h2>
            <p className="mt-3 font-bn text-sm leading-relaxed text-muted">
              পরিবারের গুগল শিট থেকে হিসাব সংগ্রহে সমস্যা হচ্ছে। এখন verified donation হিসাব দেখানো হচ্ছে। দয়া করে কয়েক মিনিট পর আবার চেষ্টা করুন অথবা সরাসরি শিট দেখুন।
            </p>
            <a
              href={site.donation.transparencyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-sage-300 bg-white px-4 py-2 font-bn text-sm font-medium text-sage-700 transition-colors hover:border-sage-400 hover:text-sage-800"
            >
              পরিবারের ট্রান্সপারেন্সি শিট দেখুন ↗
            </a>
          </div>
        </Container>
      )}

    </div>
  );
}
