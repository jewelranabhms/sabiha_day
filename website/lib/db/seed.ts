/**
 * Seed content for the local JSON store — gentle, dignified demo data so the
 * site and the app are immediately explorable.
 *
 * In production Supabase is the source of truth; run `database/seed.sql`
 * (or the admin dashboard) instead.
 */

const now = new Date();
const day = (offset: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};
const stamp = (offset: number, h = 12) => {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  d.setHours(h, 0, 0, 0);
  return d.toISOString();
};

export const SABIHA_USER_ID = '00000000-0000-4000-8000-000000000001';
export const ADMIN_USER_ID = '00000000-0000-4000-8000-000000000002';
export const FAMILY_USER_ID = '00000000-0000-4000-8000-000000000003';

export const seed = {
  app_users: [
    {
      id: SABIHA_USER_ID,
      email: 'sabiha@example.com',
      displayName: 'Sabiha',
      role: 'sabiha',
      pinHash: null,
      isActive: true,
      createdAt: stamp(-60),
    },
    {
      id: ADMIN_USER_ID,
      email: 'admin@example.com',
      displayName: 'Admin',
      role: 'admin',
      pinHash: null,
      isActive: true,
      createdAt: stamp(-60),
    },
    {
      id: FAMILY_USER_ID,
      email: 'family@example.com',
      displayName: 'Family / Medical',
      role: 'family_medical',
      pinHash: null,
      isActive: true,
      createdAt: stamp(-60),
    },
  ],

  sabiha_profile: [
    {
      id: '00000000-0000-4000-8000-000000000010',
      name: 'সাবিহা',
      photoUrl: '/sabiha.jpg',
      headline:
        'সরকারি হোমিওপ্যাথিক মেডিকেল কলেজ ও হাসপাতাল, মিরপুর, ঢাকার একজন শিক্ষার্থী।',
      bio: 'সাবিহা মেডিকেল কলেজের একজন শিক্ষার্থী। বই, গল্প আর বন্ধুদের হাসি তার পছন্দ।',
      batch: '—',
      college: 'Government Homeopathic Medical College & Hospital, Mirpur, Dhaka',
      updatedAt: stamp(-30),
    },
  ],

  // Real messages arrive via Google Sheet inbox → admin approval → website.
  // No fake/demo messages are seeded.
  messages: [],

  updates: [
    {
      id: 'u-0',
      title: 'অপারেশন সফল',
      content:
        'আজ সাবিহার অপারেশন সফলভাবে সম্পন্ন হয়েছে। আলহামদুলিল্লাহ! ডাক্তাররা বলছেন এখন সে বিশ্রামে আছে এবং রিকভারি ভালো যাচ্ছে। সবাইকে ধন্যবাদ — আপনার দোয়াই তার সবচেয়ে বড় শক্তি।',
      updateType: 'important',
      published: true,
      publishedAt: stamp(0, 21),
      notifyApp: true,
      createdBy: ADMIN_USER_ID,
      createdAt: stamp(0, 20.75),
    },
    {
      id: 'u-1',
      title: "Today's Update",
      content:
        'আজ সাবিহার শারীরিক অবস্থা মোটামুটি স্থিতিশীল। আগামীকাল chemotherapy দেওয়ার পরিকল্পনা রয়েছে।',
      updateType: 'general',
      published: true,
      publishedAt: stamp(0, 20.5),
      notifyApp: false,
      createdBy: ADMIN_USER_ID,
      createdAt: stamp(0, 20),
    },
    {
      id: 'u-2',
      title: 'পরিকল্পনা',
      content:
        'আগামীকাল প্রথম chemotherapy দেওয়ার পরিকল্পনা রয়েছে। দোয়া করবেন।',
      updateType: 'treatment',
      published: true,
      publishedAt: stamp(-1, 19),
      notifyApp: true,
      createdBy: ADMIN_USER_ID,
      createdAt: stamp(-1, 18),
    },
    {
      id: 'u-3',
      title: 'ধন্যবাদ',
      content:
        'এতগুলো ভালো কথা পাঠানোর জন্য সবাইকে ধন্যবাদ। সাবিহা প্রতিদিন বার্তাগুলো পড়ে।',
      updateType: 'general',
      published: true,
      publishedAt: stamp(-4, 12),
      notifyApp: false,
      createdBy: ADMIN_USER_ID,
      createdAt: stamp(-4, 11),
    },
  ],

  // Treatment journey timeline removed — no demo treatment events seeded.
  treatment_events: [],

  // Donations are driven by the family's Google Sheet ledger (lib/sheet.ts).
  // No fake/demo donations are seeded.
  donations: [],

  fund_goal: [
    { id: 'f-1', target: 500000, label: 'Treatment Fund' },
  ],

  /* ── private app data (demo) ─────────────────────────────────────────── */

  journal_entries: [
    {
      id: 'j-1',
      userId: SABIHA_USER_ID,
      entryDate: day(0),
      content: 'আজ সকালে জানালার পাশে বসে অনেকক্ষণ রোদ পোহালাম। মনটা হালকা লাগল।',
      mood: 4,
      photoUrl: null,
      voiceUrl: null,
      createdAt: stamp(0, 9),
      updatedAt: stamp(0, 9),
    },
    {
      id: 'j-2',
      userId: SABIHA_USER_ID,
      entryDate: day(-1),
      content: 'অনেকদিন পর বন্ধুদের সঙ্গে হাসলাম। হাসিটা মনে হচ্ছে ফিরে আসছে।',
      mood: 5,
      photoUrl: null,
      voiceUrl: null,
      createdAt: stamp(-1, 21),
      updatedAt: stamp(-1, 21),
    },
    {
      id: 'j-3',
      userId: SABIHA_USER_ID,
      entryDate: day(-2),
      content: 'আজ খুব খারাপ লাগছে। কিছু করতে ইচ্ছে করছিল না।',
      mood: 2,
      photoUrl: null,
      voiceUrl: null,
      createdAt: stamp(-2, 22),
      updatedAt: stamp(-2, 22),
    },
  ],

  daily_checks: [
    {
      id: 'c-1',
      userId: SABIHA_USER_ID,
      checkDate: day(0),
      mood: 4,
      littleThings: { prayer: true, dua: true, dhikr: false, water: true, rest: false },
      note: null,
    },
  ],

  prayer_logs: [
    { id: 'p-1', userId: SABIHA_USER_ID, logDate: day(0), fajr: true, dhuhr: true, asr: false, maghrib: false, isha: false },
  ],

  dhikr_logs: [
    { id: 'k-1', userId: SABIHA_USER_ID, dhikrName: 'SubhanAllah', logDate: day(0), count: 33, completed: true },
    { id: 'k-2', userId: SABIHA_USER_ID, dhikrName: 'Alhamdulillah', logDate: day(0), count: 12, completed: false },
    { id: 'k-3', userId: SABIHA_USER_ID, dhikrName: 'Allahu Akbar', logDate: day(0), count: 0, completed: false },
  ],

  duas: [
    {
      id: 'dua-1',
      title: "Today's Dua",
      arabic: 'اللَّهُمَّ قَوِّنِي وَصَبِّرْنِي',
      transliteration: 'Allahumma qawwinī wa ṣabbirnī',
      translation: 'হে আল্লাহ, আমাকে শক্তি ও ধৈর্য দিন।',
      category: 'today',
      sortOrder: 0,
    },
    {
      id: 'dua-2',
      title: 'শিফার দোয়া',
      arabic: 'اللَّهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَأْسَ اشْفِ أَنْتَ الشَّافِي',
      transliteration: 'Allāhumma rabban-nās, adhibil-baʾsa, ishfi antash-Shāfī',
      translation: 'হে আল্লাহ, মানুষের প্রতিপালক, কষ্ট দূর করুন। আপনিই আরোগ্য দানকারী।',
      category: 'today',
      sortOrder: 1,
    },
    {
      id: 'dua-3',
      title: 'সকালের যিকির — SubhanAllah',
      arabic: 'سُبْحَانَ اللَّهِ',
      transliteration: 'SubḥānAllāh',
      translation: 'আল্লাহ পবিত্র',
      category: 'morning',
      sortOrder: 0,
    },
    {
      id: 'dua-4',
      title: 'সকালের যিকির — Alhamdulillah',
      arabic: 'الْحَمْدُ لِلَّهِ',
      transliteration: 'Alḥamdulillāh',
      translation: 'সমস্ত প্রশংসা আল্লাহর',
      category: 'morning',
      sortOrder: 1,
    },
    {
      id: 'dua-5',
      title: 'সকালের যিকির — Allahu Akbar',
      arabic: 'اللَّهُ أَكْبَرُ',
      transliteration: 'Allāhu Akbar',
      translation: 'আল্লাহ সর্বশ্রেষ্ঠ',
      category: 'morning',
      sortOrder: 2,
    },
    {
      id: 'dua-6',
      title: 'সহজ দোয়া',
      arabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
      transliteration: 'Ḥasbunallāhu wa niʿmal-wakīl',
      translation: 'আল্লাহই আমাদের জন্য যথেষ্ট, তিনি কত উত্তম কর্মবিধায়ক।',
      category: 'evening',
      sortOrder: 0,
    },
  ],

  favourite_duas: [],

  visitors: [
    { id: 'v-1', userId: SABIHA_USER_ID, name: 'আম্মু', relationship: 'Mom', visitDate: day(0), note: 'আমার সাথে অনেকক্ষণ ছিল।', photoUrl: null },
    { id: 'v-2', userId: SABIHA_USER_ID, name: 'নুসরাত', relationship: 'Friend', visitDate: day(0), note: 'ফুল নিয়ে এসেছিল।', photoUrl: null },
    { id: 'v-3', userId: SABIHA_USER_ID, name: 'ডা. রহমান', relationship: 'Doctor', visitDate: day(-1), note: 'Treatment নিয়ে কথা বলেছেন।', photoUrl: null },
  ],

  little_victories: [
    { id: 'lv-1', userId: SABIHA_USER_ID, date: day(0), content: 'আজ কঠিন একটা দিন পার করেছি।', photoUrl: null, createdAt: stamp(0, 21) },
    { id: 'lv-2', userId: SABIHA_USER_ID, date: day(-1), content: 'অনেকদিন পর বন্ধুদের সঙ্গে হাসলাম।', photoUrl: null, createdAt: stamp(-1, 20) },
    { id: 'lv-3', userId: SABIHA_USER_ID, date: day(-2), content: 'আজ নিজেকে একটু ভালো লেগেছে।', photoUrl: null, createdAt: stamp(-2, 19) },
  ],

  memories: [
    { id: 'mm-1', userId: SABIHA_USER_ID, title: 'প্রথম দিনের ক্লাস', description: 'কলেজের প্রথম দিন, সবার সঙ্গে পরিচয়।', personName: 'ব্যাচমেটরা', relationship: 'Classmates', memoryDate: day(-400), photoUrl: null },
    { id: 'mm-2', userId: SABIHA_USER_ID, title: 'বৃষ্টির দিন', description: 'ছাদে বসে বৃষ্টি দেখা, আর গরম চা।', personName: 'আম্মু', relationship: 'Family', memoryDate: day(-120), photoUrl: null },
  ],

  photos: [],

  voice_diaries: [],

  app_settings: [
    {
      id: 'set-1',
      userId: SABIHA_USER_ID,
      notifications: { morning: true, newMessage: true, dua: true, victory: true, treatment: true },
      exportInclude: { journal: true, victories: true, photos: true, memories: true, messages: true, treatment: false, voice: false },
      updatedAt: stamp(-1),
    },
  ],

  contacts: [
    { id: 'ct-1', userId: SABIHA_USER_ID, name: 'আম্মু', relationship: 'Family', phone: '01XXXXXXXXX', sortOrder: 0 },
    { id: 'ct-2', userId: SABIHA_USER_ID, name: 'ডা. রহমান', relationship: 'Doctor', phone: '01XXXXXXXXX', sortOrder: 1 },
    { id: 'ct-3', userId: SABIHA_USER_ID, name: 'হাসপাতাল', relationship: 'Hospital', phone: '01XXXXXXXXX', sortOrder: 2 },
    { id: 'ct-4', userId: SABIHA_USER_ID, name: 'নুসরাত', relationship: 'Trusted person', phone: '01XXXXXXXXX', sortOrder: 3 },
  ],
};

export type SeedShape = typeof seed;
