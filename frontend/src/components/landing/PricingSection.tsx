// frontend/src/components/landing/PricingSection.tsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import { Building2, CheckCircle2, Crown, Gift } from "lucide-react";
import { useAuthPreview } from "@/components/providers/AuthPreviewProvider";
import { freeFeatures, premiumFeatures } from "@/lib/landing-data";
import {
  CORPORATE_LONG_TERM_DISCOUNT_PERCENT,
  CORPORATE_MIN_STUDENTS,
  CORPORATE_PRICE_PER_STUDENT,
  calcCorporateBreakdown,
  corporateDurations,
  corporateQuickCounts,
  formatTaka,
  premiumPlans,
  toBanglaNumber,
} from "@/lib/pricing";

// প্ল্যানের live দাম (admin Settings-এ বদলালে এখান থেকে দেখা যায়)
type LivePlan = { id: string; label: string; months: number; price: number };

// সুবিধার তালিকা দেখানোর ছোট কম্পোনেন্ট
function FeatureList({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-sm">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-primary" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export interface PricingSectionProps {
  showFreePlan?: boolean;
  showPremiumPlan?: boolean;
  showCorporatePlan?: boolean;
}

export function PricingSection(props: PricingSectionProps = {}) {
  const { isLoggedIn } = useAuthPreview();
  const [months, setMonths] = useState<number>(1);
  // ইনপুটে টাইপ করার সুবিধার জন্য সংখ্যাটি টেক্সট হিসেবে রাখা হয়েছে
  const [studentsInput, setStudentsInput] = useState("100");
  const [visibility, setVisibility] = useState<PricingSectionProps>({
    showFreePlan: props.showFreePlan ?? true,
    showPremiumPlan: props.showPremiumPlan ?? true,
    showCorporatePlan: props.showCorporatePlan ?? true,
  });
  // প্রিমিয়াম প্ল্যান: default static, live endpoint-এ পাইলে সেটাই চলে
  const [plans, setPlans] = useState<LivePlan[]>(premiumPlans as unknown as LivePlan[]);

  useEffect(() => {
    if (
      props.showFreePlan !== undefined ||
      props.showPremiumPlan !== undefined ||
      props.showCorporatePlan !== undefined
    )
      return;
    apiFetch<{ showFreePlan: boolean; showPremiumPlan: boolean; showCorporatePlan: boolean }>(
      "/api/public/settings",
    ).then((res) => {
      if (res.ok) {
        setVisibility({ ...res.data });
      }
    });
  }, []);

  useEffect(() => {
    apiFetch<{ items: LivePlan[] }>("/api/public/plans").then((res) => {
      if (res.ok && res.data.items.length > 0) {
        setPlans(res.data.items);
      }
    });
  }, []);

  // কর্পোরেট: মোট দাম, ছাড় ও ছাড়ের পরের দাম
  const students = Number(studentsInput) || 0;
  const isBelowMin = students < CORPORATE_MIN_STUDENTS;
  const bill = calcCorporateBreakdown(students, months);

  const chipClass = (active: boolean) =>
    `rounded-lg border py-2 text-sm transition-colors ${
      active
        ? "border-primary bg-primary/10 font-medium text-primary"
        : "border-border hover:border-primary/50"
    }`;

  return (
    <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
      <div className="mb-10 text-center">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">
          আপনার জন্য সঠিক প্ল্যান বেছে নিন
        </h2>
        <p className="mt-2 text-muted-foreground">
          ব্যক্তিগত শিক্ষার্থী থেকে কোচিং সেন্টার — সবার জন্য প্ল্যান
        </p>
      </div>

      {/* ফ্রি এবং প্রিমিয়াম প্ল্যান (পাশাপাশি) */}
      <div className="mb-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* ফ্রি প্ল্যান */}
          {visibility.showFreePlan && (
            <article key="free-plan" className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Gift size={18} />
                </span>
                <h3 className="font-display text-lg font-bold">ফ্রি</h3>
              </div>

              <div className="mb-1 font-display text-3xl font-bold text-primary">
                {formatTaka(0)}
              </div>
              <p className="mb-5 text-sm text-muted-foreground">
                নিবন্ধনের পর ৭ দিন নিচের সব সুবিধা পাবেন। ৭ দিন শেষে অ্যাকাউন্ট বিজ্ঞাপনসহ
                Read Mode-এ চলবে।
              </p>

              <FeatureList items={freeFeatures} />

              <Link
                href={isLoggedIn ? "/dashboard" : "/register"}
                className="mt-6 block rounded-lg bg-primary px-6 py-2.5 text-center text-sm font-medium text-primary-foreground hover:opacity-90 lg:mt-auto"
              >
                {isLoggedIn ? "ড্যাশবোর্ডে যান" : "ফ্রি শুরু করুন"}
              </Link>
            </article>
          )}

          {/* প্রিমিয়াম প্ল্যানগুলো */}
          {visibility.showPremiumPlan &&
            plans.map((plan) => (
              <article
                key={plan.id}
                className="flex flex-col rounded-2xl border-2 border-primary bg-card p-5 shadow-lg transition-transform hover:scale-[1.02]"
              >
                <div className="mb-3 flex items-center gap-2">
                  <Crown size={16} className="text-accent" />
                  <h4 className="font-display text-base font-bold">{plan.label}</h4>
                </div>

                <div className="mb-4 font-display text-2xl font-bold text-primary">
                  {formatTaka(plan.price)}
                </div>

                <FeatureList items={premiumFeatures} />

                <Link
                  href={isLoggedIn ? `/checkout?plan=${plan.id}` : `/register?plan=premium-${plan.id}`}
                  className="mt-4 block rounded-lg bg-accent px-4 py-2.5 text-center text-sm font-medium text-accent-foreground hover:opacity-90 lg:mt-auto"
                >
                  {isLoggedIn ? "এখনই পেমেন্ট করুন" : "প্রিমিয়াম নিন"}
                </Link>
              </article>
            ))}
        </div>
      </div>

      {/* কর্পোরেট প্ল্যান (নিচে) */}
      {visibility.showCorporatePlan && (
        <div className="mt-16 border-t border-border pt-16">
          <div className="mx-auto max-w-4xl">
            <div className="mb-8 flex items-center justify-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary/15 text-secondary dark:text-blue-300">
                <Building2 size={20} />
              </span>
              <h3 className="font-display text-xl font-bold italic">কর্পোরেট প্ল্যান</h3>
            </div>

            <article key="corporate-plan" className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-md md:p-8">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <div>
                  <div className="mb-1 font-display text-4xl font-bold text-primary">
                    {formatTaka(CORPORATE_PRICE_PER_STUDENT)}
                    <span className="text-sm font-normal text-muted-foreground">
                      {" "}
                      / শিক্ষার্থী / মাস
                    </span>
                  </div>
                  <p className="mb-6 text-sm text-muted-foreground">
                    ন্যূনতম {toBanglaNumber(CORPORATE_MIN_STUDENTS)} জন শিক্ষার্থী। ২ বছর বা তার
                    বেশি মেয়াদে {toBanglaNumber(CORPORATE_LONG_TERM_DISCOUNT_PERCENT)}% ছাড়।
                  </p>

                  {/* মেয়াদ */}
                  <div className="mb-2 text-sm font-medium">মেয়াদ বাছাই করুন</div>
                  <div className="mb-6 grid grid-cols-3 gap-2">
                    {corporateDurations.map((d) => (
                      <button
                        key={d.months}
                        onClick={() => setMonths(d.months)}
                        aria-pressed={months === d.months}
                        className={chipClass(months === d.months)}
                      >
                        {d.label}
                        {d.discountPercent > 0 && (
                          <span className="mt-0.5 block text-xs text-emerald-600 dark:text-emerald-400">
                            −{toBanglaNumber(d.discountPercent)}%
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* শিক্ষার্থী সংখ্যা */}
                  <label htmlFor="students" className="mb-2 block text-sm font-medium">
                    শিক্ষার্থীর সংখ্যা
                  </label>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {corporateQuickCounts.map((count) => (
                      <button
                        key={count}
                        onClick={() => setStudentsInput(String(count))}
                        className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                          students === count
                            ? "border-primary bg-primary/10 text-primary font-medium"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        {toBanglaNumber(count)}
                      </button>
                    ))}
                  </div>
                  <input
                    id="students"
                    type="number"
                    min={CORPORATE_MIN_STUDENTS}
                    value={studentsInput}
                    onChange={(e) => setStudentsInput(e.target.value)}
                    className="w-full rounded-lg border border-border bg-muted px-4 py-2.5 text-base outline-none focus:border-primary"
                  />
                  {isBelowMin && (
                    <p className="mt-2 text-sm text-red-500">
                      ন্যূনতম {toBanglaNumber(CORPORATE_MIN_STUDENTS)} জন শিক্ষার্থী প্রয়োজন।
                    </p>
                  )}
                </div>

                <div className="flex flex-col">
                  {/* হিসাব */}
                  <div className="rounded-xl bg-muted p-5">
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>
                        {toBanglaNumber(students)} জন × {toBanglaNumber(months)} মাস
                      </span>
                      {!isBelowMin && bill.discount > 0 && (
                        <span>{formatTaka(bill.subtotal)}</span>
                      )}
                    </div>
                    {!isBelowMin && bill.discount > 0 && (
                      <div className="mt-2 flex items-center justify-between text-sm text-emerald-600 dark:text-emerald-400">
                        <span>ছাড় ({toBanglaNumber(bill.discountPercent)}%)</span>
                        <span>−{formatTaka(bill.discount)}</span>
                      </div>
                    )}
                    <div className="mt-4 border-t border-border pt-4 flex items-baseline justify-between">
                      <span className="text-base font-semibold">মোট প্রদেয়</span>
                      <span className="font-display text-3xl font-bold text-primary">
                        {isBelowMin ? "—" : formatTaka(bill.total)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex-1">
                    <p className="mb-3 text-sm font-semibold text-muted-foreground">
                      প্রতিটি শিক্ষার্থী পাবে:
                    </p>
                    <FeatureList items={premiumFeatures} />
                  </div>

                  {isBelowMin ? (
                    <span className="mt-8 block cursor-not-allowed rounded-lg bg-muted px-6 py-3 text-center text-sm font-medium text-muted-foreground lg:mt-auto">
                      কর্পোরেট অ্যাকাউন্ট খুলুন
                    </span>
                  ) : (
                    <Link
                      href={`/corporate/register?students=${students}&months=${months}`}
                      className="mt-8 block rounded-lg bg-secondary px-6 py-3 text-center text-sm font-medium text-secondary-foreground hover:opacity-90 lg:mt-auto shadow-md"
                    >
                      কর্পোরেট অ্যাকাউন্ট খুলুন
                    </Link>
                  )}
                </div>
              </div>
            </article>
          </div>
        </div>
      )}
    </section>
  );
}
