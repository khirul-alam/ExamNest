# ExamNest প্রজেক্টের বর্তমান অবস্থা ও রোডম্যাপ

## ১. সম্পন্ন হওয়া কাজ (Completed)
- **Authentication (Phase 1):** Better Auth ইমপ্লিমেন্ট করা হয়েছে এবং ডেমো মোডের পরিবর্তে আসল সেশন-বেসড লগইন ও রেজিস্ট্রেশন সিস্টেম যুক্ত করা হয়েছে।
- **Exam Attempt (Phase 2):** `backend/src/modules/attempt/` তৈরি — `user_exam_attempts` মডেল, submit/list/stats API (`/api/attempts`), এবং `ExamRunner.tsx`-এ submit-এর সময় API কল। End-to-end টেস্ট করা হয়েছে (কমিট `75da103`)।
- **Job Circular & Current Affairs (Phase 3):**
  - ব্যাকএন্ড: `job.model/service/routes` ও `current-affairs.model/service/routes`, public + admin API, seed স্ক্রিপ্ট (কমিট `4c0883a`)
  - ফ্রন্টএন্ড: `JobsExplorer`, `CurrentAffairsExplorer`, দুটো detail page ব্যাকএন্ড API-তে যুক্ত (demo fallback সহ), admin CRUD পেজ `/admin/jobs` ও `/admin/current-affairs` (কমিট `7ec840d`)
  - সব CRUD endpoint টেস্ট করা হয়েছে (GET/POST/PATCH/DELETE)
- **Content API:** পাবলিক কনটেন্ট এপিআই (Subjects, Chapters, Topics, MCQs) তৈরি ও যুক্ত করা হয়েছে।
- **Revision Module:** Spaced Repetition লজিক (SM-2) ও AI অ্যানালিটিক্স সার্ভিসের ব্যাকএন্ড মডেল তৈরি করা হয়েছে।
- **Dashboard Integration:** ড্যাশবোর্ডে স্মার্ট রিভিশন কার্ড যুক্ত করা হয়েছে।
- **Admin Utilities:** অ্যাডমিন অ্যাকাউন্ট তৈরি এবং ভুল পাসওয়ার্ড রিসেট করার জন্য ডায়াগনস্টিক ও ইউটিলিটি স্ক্রিপ্ট যোগ করা হয়েছে।
- **Exam System Fix:** পূর্বের কমিটে ভাঙা `ExamRunner.tsx` ও অন্যান্য পেজগুলো সঠিকভাবে রিস্টোর করা হয়েছে।
- **Advanced User Features (Phase 4):** বুকমার্ক, নোট, লিডারবোর্ড ও নোটিফিকেশন — ব্যাকএন্ড মডেলসব `app.ts`-এ wire করা এবং ফ্রন্টএন্ডের `useBookmarks`/`useNotes`/`useLeaderboard`/`useNotifications` হুকস সব API-ভিত্তিক। লিডারবোর্ডের my-position আগে থেকেই `/leaderboard/my-rank`-এ যুক্ত।
- **Premium & Payment (Phase 5):**
  - ব্যাকএন্ড: `premium` মডিউল (`/premium/status`, অ্যাডমিন `/premium/activate`, ৭ দিনের ফ্রি ট্রায়াল) — কমিট `7f2a4f2`
  - ব্যাকএন্ড: `payment` মডিউল (`/payments/orders`, mock confirm, অ্যাডমিন confirm/cancel) — কমিট `51108e8`
  - ফ্রন্টএন্ড: `usePremiumStatus` হুক + ড্যাশবোর্ডের demo ট্রায়াল ব্যানারের জায়গায় আসল প্রিমিয়াম/ট্রায়াল অবস্থা — কমিট `8e78e69`
- **PWA & মোবাইল (Phase 6):**
  - `public/manifest.json` (web app manifest), `public/icons/icon.svg` (৫১২×৫১২ আইকন) ও `public/sw.js` হ্যান্ড-রাইটেড service worker (static ক্যাশ-ফার্স্ট, `/api/*` সবসময় লাইভ, শুধু প্রোডে রিজিস্টার) — কমিট `2f4459d`
  - `ServiceWorkerProvider` client কম্পোনেন্ট ও রুট লেআউটে PWA/`viewport` মেটাডাটা যুক্ত
  - মোবাইল রেসপন্সিভ ভেরিফাইড (Navbar-এ মোবাইল মেনু, explorer-গুলো `sm:grid-cols` + `flex-wrap`), `tsc --noEmit` ক্লিন, প্রোডাকশন বিল্ড পাস
- **Dashboard ↔ Backend:** `useAttempts` এখন লগইন করলে `/attempts` থেকে ডাটা টানে, না পেলে লোকাল ফলব্যাক। ড্যাশবোর্ডের demo ট্রায়াল ব্যানারও ব্যাকএন্ডের `/premium/status` দিয়ে বদলানো হয়েছে।

## ২. বাকি থাকা কাজ (Pending/Rest)
- **নিরাপত্তা আপডেট (ঐচ্ছিক):** Next.js 16.4.4-এ একটি পরিচিত security advisory আছে — বিল্ড করার সময় Next.js নিজেই upgrade সুপারিশ করেছে। এখনো রান করা হয়নি; চাইলে আলাদা গিট worktree-তে `next upgrade` চালানো যাবে।
- রোডম্যাপের ৬টি ফেস (Phase 1–6) সব শেষ হয়েছে।

## ৩. পরবর্তী লক্ষ্য (Next Steps)
**Phase 6 সম্পন্ন হয়েছে** — PWA manifest, service worker ও আইকন যুক্ত, লেআউটে SW রিজিস্ট্রেশন ও `viewport` মেটাডাটা, মোবাইল রেসপন্সিভ ভেরিফাইড (কমিট `2f4459d`)। পরবর্তী পদক্ষেপ:
- চাইলে Next.js-এর security advisory ঠিক করার জন্য upgrade (আলাদা worktree-তে, রিস্ক নিবৃতা)।
- প্রোডাকশন ডিপ্লয়মেন্টে PWA পরীক্ষা (service worker শুধু `npm run build && next start`-এ কাজ করে; `next dev`-এ না)।
