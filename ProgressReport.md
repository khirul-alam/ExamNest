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
- **নিরাপত্তা আপডেট (সম্পন্ন):** Next.js 16.4.4 → 16.5.3-এ upgrade করা হয়েছে (security advisory) — কমিট `2de6eef`।
- **Model Tests (মডেল টেস্ট) অ্যাডমিন CRUD:**
  - ব্যাকএন্ড: `model-test` মডিউল — `model_test.model/service/routes`, public API (`/api/model-tests`, শুধু প্রকাশিত) ও admin CRUD (`/api/admin/model-tests`) — কমিট `e85cdfe`
  - ফ্রন্টএন্ড: `/admin/model-tests` অ্যাডমিন CRUD পেজ (সৃষ্টি/সম্পাদনা/মুছুন, MCQ বাছাই, সার্চ ও স্ট্যাটাস ফিল্টার), nav-এ placeholder-এর জায়গায় আসল পেজ — কমিট `5cd873f`
- **Previous Questions (বিগত প্রশ্ন) অ্যাডমিন CRUD:**
  - ব্যাকএন্ড: `previous-question` মডিউল — `previous_questions` কালেকশন (এক ডকুমেন্ট = এক বিগত পরীক্ষা: name, organization, post, year, kind, questionIds, status), public API (`/api/previous-questions`, লগইন-প্রোটেক্টেড, শুধু প্রকাশিত) ও admin CRUD (`/api/admin/previous-questions`)
  - ফ্রন্টএন্ড: `/admin/previous-questions` অ্যাডমিন CRUD পেজ (সৃষ্টি/সম্পাদনা/মুছুন, প্রতিষ্ঠান datalist, প্রশ্ন বাছাই, সার্চ ও প্রতিষ্ঠান ফিল্টার), nav-এর "ধাপ 12-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; রাউট মাউন্টেড (লগইন-বিরহীন 401 রেসপনস)
- **Users (ব্যবহারকারী) অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `users` মডিউল — Better Auth-এর admin plugin enable করা (কাস্টম `adminRoles: super_admin/content_admin` ও role permission map), `/api/admin/users` তালিকা (সার্চ + পেজিনেশন), `/api/admin/users/:id` বিস্তারিত (প্রোফাইল + প্রিমিয়াম অবস্থা + পরীক্ষার পরিসংখ্যান + বুকমার্ক সংখ্যা), `/:id/block` ও `/:id/unblock` (কারণসহ), `/:id/reset-password` (পাসওয়ার্ড রিসেট লিংক পাঠানো)
  - ফ্রন্টএন্ড: `/admin/users` পেজ — ব্যবহারকারী তালিকা, সার্চ, পেজিনেশন, বিস্তারিত মোডাল (প্রোফাইল, রোল, নিবন্ধনের তারিখ, সাবস্ক্রিপশন, পরীক্ষা ইতিহাস, বুকমার্ক), ব্লক/আন-ব্লক ও পাসওয়ার্ড রিসেট লিংক পাঠানোর বাটন; nav-এর "ধাপ ১৩-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, লগইন-সহ list/detail/block/unblock/reset/search সব সফল)
- **Corporate (কর্পোরেট) অ্যাডমিন CRUD:**
  - ব্যাকএন্ড: `corporate` মডিউল — `corporate` কালেকশন (institutionName, seats (min 20), months, discountPercent, subtotal, total, invoiceNo, paymentStatus, paidUntil, members[]), প্রাইসিং লজিক (প্রতি শিক্ষার্থী ১০০ টাকা, ন্যূনতম ২০ জন, ২৪ মাসে ২০% ছাড়), INV-YYYY-NNNN ইভয়েস, admin CRUD (`/api/admin/corporate`), ছাত্র যোগ (একক/CSV), সফ্ট ডিলিট
  - ফ্রন্টএন্ড: `/admin/corporate` পেজ — তালিকা (ইভয়েস, প্রতিষ্ঠান, সিট, মাস, টোটাল, পেমেন্ট স্ট্যাটাস, মেয়াদ), সৃষ্টি/সম্পাদনা মোডাল (প্রাইসিং ব্রেকডাউন লাইভ), বিস্তারিত মোডাল (তালিকা, একক ইমেল/মোবাইল যোগ, CSV ইমপোর্ট, পেমেন্ট স্ট্যাটাস টগল, মুছে ফেলা), nav-এর "ধাপ ১৩-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)
- **Plans & Pricing (প্ল্যান ও মূল্য) অ্যাডমিন CRUD:**
  - ব্যাকএন্ড: `plans` মডিউল — `plans` কালেকশন (id, label, months, price, version, priceHistory[]), `coupons` কালেকশন (code, planId, type, value, maxUses, useCount, expiresAt, notes), admin CRUD (`/api/admin/plans`), দাম বদলালে নতুন সংস্করণ ও ইতিহাস সংরক্ষণ, কুপন ভ্যালিডেশন
  - ফ্রন্টএন্ড: `/admin/plans` পেজ — ট্যাব-বেসড ইন্টারফেস (প্ল্যান ও কুপন), প্ল্যান তালিকা (সংস্করণ ও দামের ইতিহাস), সৃষ্টি/সম্পাদনা মোডাল, কুপন তালিকা (অবস্থা, ব্যবহার ও মেয়াদ), কুপন CRUD মোডাল, nav-এর "ধাপ ১৩-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)
- **Subscriptions (সাবস্ক্রিপশন) অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `subscriptions` মডিউল — `premium_status` কালেকশনে `cancelledAt` ফিল্ড যোগ, সাবস্ক্রিপশন তালিকা (`/api/admin/subscriptions`, অবস্থা ফিল্টার: চলমান/মেয়াদোত্তীর্ণ/বাতিল + নাম/ইমেইল সার্চ, ফ্রি ট্রায়াল শনাক্ত), মেয়াদ বাড়ানো (`/:userId/extend`, প্ল্যান অনুযায়ী দিন যোগ), কাস্টম মেয়াদ (`/:userId/validity`, দিন সংখ্যা বা নতুন তারিখ), বাতিল ও ফেরাটানা (`/:userId/cancel`, `/:userId/restore`)
  - ফ্রন্টএন্ড: `/admin/subscriptions` পেজ — ব্যবহারকারী তালিকা (নাম, ইমেইল, অবস্থা ব্যাজ, ফ্রি ট্রায়াল চিপ, মেয়াদ শেষ, বাকি দিন), সার্চ ও অবস্থা ফিল্টার, মেয়াদ পরিবর্তন মোডাল (প্ল্যান বেছে মেয়াদ বাড়ানো, কাস্টম দিন/তারিখ, বাতিল/ফেরাটানা), nav-এর "ধাপ ১৩-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)
- **Payments (পেমেন্ট) অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `payment-admin.routes.ts` — পেমেন্ট অর্ডার তালিকা (`/api/admin/payments`, ফিল্টার: স্ট্যাটাস/প্রোভাইডার/সার্চ (নাম/ইমেইল/অর্ডার আইডি)/তারিখ পরিসর), `payment.service.ts`-এ `listAllOrdersForAdmin` (Better Auth-এর user কালেকশন join, পেজিনেশন), pending অর্ডার হাতে পরিশোধিত করা (`POST /api/admin/payments/orders/:providerOrderId/confirm` → completeOrder)
  - ফ্রন্টএন্ড: `/admin/payments` পেজ — অর্ডার টেবিল (ব্যবহারকারী, অর্ডার, পরিমাণ, পদ্ধতি, তারিখ, অবস্থা, অ্যাকশন), সার্চ ও স্ট্যাটাস/প্রোভাইডার/তারিখ ফিল্টার, অবস্থা ব্যাজ (pending→amber, paid→emerald, failed→red, cancelled→slate), pending অর্ডারের জন্য "পরিশোধ" বাটন, বিস্তারিত মোডাল; nav-এর "ধাপ ১৩-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)
- **Reports & Feedback (রিপোর্ট ও মতামত) অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `feedback` মডিউল — `feedback_reports` কালেকশন (userId, kind (error/feedback), targetType (mcq/topic/subject), targetId, targetLabel, description, screenshot, status (pending→reviewing→resolved/rejected), statusNote, statusChangedAt + timestamps), অ্যাডমিন তালিকা (`/api/admin/feedback`, Better Auth-এর user কালেকশন join, status/kind ফিল্টার + নাম/ইমেইল/বিবরণ সার্চ, অবস্থা-ক্রম অনুযায়ী সর্ট), অবস্থা বদল (`POST /api/admin/feedback/:id/status` + টীকা, অডিট লগসহ)
  - ফ্রন্টএন্ড: `/admin/feedback` পেজ — রিপোর্ট টেবিল (ব্যবহারকারী, ধরন, লক্ষ্য, বিবরণ, তারিখ, অবস্থা, অ্যাকশন), সার্চ ও ধরন/অবস্থা ফিল্টার, অবস্থা ব্যাজ (pending→amber, reviewing→blue, resolved→emerald, rejected→red), লক্ষ্য অনুযায়ী সরাসরি সম্পাদনা পেজ-এ যাওয়ার লিংক (`/admin/mcq/{id}` · `/admin/topics/{id}` · `/admin/subjects/{id}`), বিস্তারিত মোডাল (বিবরণ, স্ক্রিনশট, অবস্থার টীকা ও status-change বাটন); nav-এর "ধাপ ১৪-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)
- **Reports (রিপোর্ট) অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `reports` মডিউল — ডেটা-এগ্রিগেশন মডিউল (নতুন Mongoose মডেল নয়), existing কালেকশন থেকে তথ্য: users (Better Auth), subjects, model_tests, user_exam_attempts, payment_orders, corporate_accounts, premium_status, plans; `GET /api/admin/reports` (filters: `from`, `to`, `subject`, `exam`, `institution`) → `{ summary, subjects[], exams[], payments[], institutions[] }` — summary-তে মোট ব্যবহারকারী, সক্রিয় প্রিমিয়াম, মোট চেষ্টা, আয় (অনলাইন + কর্পোরেট) সহ
  - ফ্রন্টএন্ড: `/admin/reports` পেজ — স্ট্যাট কার্ড (ব্যবহারকারী, প্রিমিয়াম, আয়, MCQ, পরীক্ষা, চেষ্টা, প্রতিষ্ঠান), ফিল্টার (তারিখ, বিষয়, পরীক্ষা, প্রতিষ্ঠান সার্চ), sortable table (বিষয়/পরীক্ষা/পেমেন্ট/প্রতিষ্ঠান, হেডারে ক্লিক করলে সাজানো), CSV/Excel এক্সপোর্ট ও প্রিন্ট/PDF বাটন (browser print dialog → PDF); nav-এর "ধাপ ১৪-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)
- **ঘোষণা (নোটিশ) অ্যাডমিন CRUD:**
  - ব্যাকএন্ড: `notices` মডিউল — `notices` কালেকশন (type: scrolling_notice/banner/ad, title, content, linkUrl, active + timestamps, সফ্ট ডিলিট `deletedAt`), অ্যাডমিন CRUD (`/api/admin/notices`: type/active ফিল্টারসহ তালিকা, বিস্তারিত, তৈরি, হালনাগাদ, মুছে ফেলা — প্রতিটিতে অডিট লগ)
  - ফ্রন্টএন্ড: `/admin/notices` পেজ — নোটিশ তালিকা (শিরোনাম + সংক্ষিপ্ত লেখা, ধরনের ব্যাজ, লিংক, সক্রিয় অবস্থা, তৈরির তারিখ), সার্চ ও ধরন/সক্রিয় ফিল্টার, তৈরি/সম্পাদনা মোডাল (ধরন, শিরোনাম, লেখা, লিংক, সক্রিয় অবস্থা), মুছে ফেলার নিশ্চিতকরণ; nav-এর "ধাপ ১৪-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)
- **অ্যাডমিন ও অনুমতি অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `admins` মডিউল — Better Auth-এর admin plugin ব্যবহার করে: `GET /api/admin/admins` (অ্যাডমিন তালিকা, নাম/ইমেইল সার্চ + ভূমিকা ফিল্টার), `POST /api/admin/admins/:id/set-role` (ভূমিকা বদল, নিজের ভূমিকা বদলাতে দেয় না, অডিট লগ), `GET /api/admin/admins/:id/sessions` (লগইনের ইতিহাস — মোবাইল/আইপি সহ), `POST /api/admin/admins/:id/sessions/:sessionId/revoke` (একটি সেশন বাতিল, অডিট লগ), `POST /api/admin/admins/verify-password` (গুরুত্বপূর্ণ কাজের আগে পাসওয়ার্ড আবার যাচাই)
  - ফ্রন্টএন্ড: `/admin/admins` পেজ — অ্যাডমিন তালিকা (ভূমিকা ব্যাজ, নিষিদ্ধ ব্যাজ), সার্চ ও ভূমিকা ফিল্টার, "ভূমিকা বদল" মোডাল ও "লগইনের ইতিহাস" (সেশন তালিকা, সেশন বাতিল); ভূমিকা বদল ও সেশন বাতিলের আগে পাসওয়ার্ড আবার চাওয়ার মেকানিজম; nav-এর "ধাপ ১৪-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)
- **Audit Log (অডিট লগ) অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `audit` মডিউল — `audit-log.model.ts` (আগে থেকেই ছিল, immutable), নতুন `audit-log.service.ts` (লগের তালিকা: action/entityType/search/date-range ফিল্টার + পেজিনেশন) ও `audit-log.routes.ts` (`GET /api/admin/audit-logs`, `requireAdmin` গার্ড-এর নিচে)
  - ফ্রন্টএন্ড: `/admin/audit-logs` পেজ — লগের কার্ড লিস্ট (ক্যাকশন, এন্টিটি, কারকেট, ভূমিকা, IP, আগের ও নতুন মান পাশাপাশি), সার্চ ও ক্যাকশন/এন্টিটি ফিল্টার, তারিখ পরিসর, পেজিনেশন; nav-এর "ধাপ ১৪-এ তৈরি হবে" placeholder-এর জায়গায় আসল পেজ (`step: null`)
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে)

- **Recycle Bin (রিসাইকেল বিন) অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `recycle` মডিউল — `recycle.service.ts` (`listDeleted`, `restoreKind`, `purgeKind`), `recycle.routes.ts` (`GET /api/admin/recycle-bin`, `POST /:kind/:id/restore`, `POST /:kind/:id/purge`), `admin.routes.ts`-এ মাউন্ট। শুধু টপিক ও MCQ সফ্ট-ডিলিট আইটেম (বিষয় সফ্ট-ডিলিট করে না)।
  - ফ্রন্টএন্ড: `/admin/recycle-bin` পেজ — মুছে ফেলা টপিক ও MCQ-র তালিকা, প্রকার ফিল্টার ও পেজিনেশন, পুনরুদ্ধার ও স্থায়ী মুছে ফেলার নিশ্চিতকরণ-backed মোডাল; নেভ-bar থেকে placeholder (`step: 14`) বদলে আসল পেজ (`step: null`)।
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীনে 401, পেজ লোড হচ্ছে 200)

- **Settings (সেটিংস) অ্যাডমিন পেজ:**
  - ব্যাকএন্ড: `settings` মডিউল — `PlatformSettings` মডেল, `settings.service.ts` (`getPlatformSettings`, `updatePlatformSettings`), `settings.routes.ts` (`GET/PUT /api/admin/settings`), `admin.routes.ts`-এ `/settings` মাউন্ট, `settings.update`-এ অডিট লগ।
  - ফ্রন্টএন্ড: `/admin/settings` পেজ — যোগাযোগের ইমেইল, ফোন ও ঠিকানা; ফ্রি ট্রায়াল ৭ দিন, পাস মার্ক, নেগেটিভ মার্কিং ও কর্পোরেট ন্যূনতম আসন; প্রতিটি পরীক্ষার ফলাফলে সেই সময়ের মান জমা থাকার নোটিস; `step: null`সহ নেভ-আইটেম।
  - যাচাই: দুই সাইডের typecheck ক্লিন; endpoint টেস্ট করা (লগইন-বিরহীন 401), প্রোডাকশন বিল্ড পাস।

## ২. বাকি থাকা কাজ (Pending/Rest)
- রোডম্যাপের ৬টি ফেস (Phase 1–6) সব শেষ হয়েছে, সাথে মডেল টেস্ট, বিগত প্রশ্ন, ব্যবহারকারী, কর্পোরেট, প্ল্যান, সাবস্ক্রিপশন, রিপোর্ট ও মতামত, ঘোষণা (নোটিশ) অ্যাডমিন পেজও যুক্ত হয়েছে।
- বিগত প্রশ্ন পেজের MCQ ডাটা এখন Admin Panel থেকে আসছে; ভবিষ্যতে পিডিএফ/ফাইল থেকে বিগত প্রশ্ন ইমপোর্টের সুবিধা যোগ করা যাবে।
- ধাপ ১৩ (পেমেন্ট) ও ধাপ ১৪-এর রিপোর্ট, মতামত, ঘোষণা, অ্যাডমিন ও অনুমতি, অডিট লগ ও রিসাইকেল বিন পেজগুলো সম্পন্ন।

## ৩. পরবর্তী লক্ষ্য (Next Steps)
**Phase 6 সম্পন্ন** — PWA manifest, service worker ও আইকন যুক্ত, লেআউটে SW রিজিস্ট্রেশন ও `viewport` মেটাডাটা, মোবাইল রেসপন্সিভ ভেরিফাইড (কমিট `2f4459d`)। Next.js security advisoryও ঠিক হয়েছে (কমিট `2de6eef`)। পরবর্তী পদক্ষেপ:
- প্রোডাকশন ডিপ্লয়মেন্টে PWA পরীক্ষা (service worker শুধু `npm run build && next start`-এ কাজ করে; `next dev`-এ না)।
- প্রোডাকশনে `previous_questions` ও `model_tests` কালেকশনে আসল ডাটা যোগ করা, এবং প্রয়োজনে পিডিএফ থেকে প্রশ্ন ইমপোর্টের টুল তৈরি।
