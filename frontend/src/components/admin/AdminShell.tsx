// frontend/src/components/admin/AdminShell.tsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ExternalLink, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useAdminSession } from "@/components/admin/AdminGate";
import { useTheme } from "@/components/providers/ThemeProvider";
import { adminNav, findAdminNavItem, isAdminRouteBuilt } from "@/lib/admin/nav";
import { toBanglaNumber } from "@/lib/pricing";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useAdminSession();
  const { isDark, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // পেজ বদলালে মোবাইলের ড্রয়ার বন্ধ হয়ে যাবে
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // Esc চাপলে ড্রয়ার বন্ধ
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const current = findAdminNavItem(pathname);

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);

  const handleLogout = async () => {
    await logout();
    router.push("/admin-login");
  };

  return (
    <div className="flex min-h-screen flex-1 bg-background">
      {/* মোবাইলে ড্রয়ার খুললে পেছনের অন্ধকার পর্দা */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0 ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-emerald-800 font-display text-sm font-bold text-white">
              EN
            </span>
            <span>
              <span className="block font-display text-sm font-bold leading-tight text-primary">
                ExamNest
              </span>
              <span className="block text-xs leading-tight text-muted-foreground">Admin Panel</span>
            </span>
          </Link>
          <button
            onClick={() => setDrawerOpen(false)}
            aria-label="মেনু বন্ধ করুন"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3" aria-label="অ্যাডমিন মেনু">
          {adminNav.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 px-3 text-xs font-semibold tracking-wide text-muted-foreground">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  const built = isAdminRouteBuilt(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                          active
                            ? "bg-primary font-medium text-primary-foreground"
                            : "hover:bg-muted"
                        }`}
                      >
                        <Icon size={16} className="shrink-0" />
                        <span className="flex-1 truncate">{item.label}</span>
                        {!built && item.step !== null && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              active
                                ? "bg-white/20 text-primary-foreground"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            ধাপ {toBanglaNumber(item.step)}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      {/* ডান পাশ: Topbar ও কনটেন্ট */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="মেনু খুলুন"
              aria-expanded={drawerOpen}
              className="rounded-md p-2 hover:bg-muted lg:hidden"
            >
              <Menu size={20} />
            </button>
            <h2 className="font-display text-lg font-bold">{current?.label ?? "অ্যাডমিন"}</h2>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary sm:inline">
              {user.role === "super_admin" ? "Super Admin" : "Content Admin"}
            </span>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground hover:bg-muted"
            >
              <ExternalLink size={15} /> <span className="hidden sm:inline">সাইট দেখুন</span>
            </a>
            <button
              onClick={toggleTheme}
              aria-label="থিম পরিবর্তন"
              className="rounded-md p-2 text-muted-foreground hover:bg-muted"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm text-red-500 hover:bg-muted"
            >
              <LogOut size={15} /> <span className="hidden sm:inline">লগআউট</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}