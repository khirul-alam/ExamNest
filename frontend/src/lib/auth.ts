// frontend/src/lib/auth.ts
// Better Auth API কল করার সহায়ক ফাংশনসমূহ
import { API_URL } from "./api/client";

export type Session = {
  user: {
    id: string;
    email: string;
    name: string;
    role?: string;
  };
  expiresAt: string;
};

export async function signInEmail(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${API_URL}/auth/sign-in/email`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (res.status === 401 || res.status === 400) {
      return { ok: false, error: "ইমেইল বা পাসওয়ার্ড সঠিক নয়" };
    }
    if (!res.ok) {
      return { ok: false, error: "লগইন ব্যর্থ হয়েছে" };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "সার্ভারের সাথে যোগাযোগ করা যায়নি" };
  }
}

export async function signUpEmail(name: string, email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${API_URL}/auth/sign-up/email`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    if (res.status === 401 || res.status === 400) {
      const data = await res.json().catch(() => ({ error: { message: "নিবন্ধন ব্যর্থ হয়েছে" } }));
      return { ok: false, error: data.error?.message ?? "নিবন্ধন ব্যর্থ হয়েছে" };
    }
    if (!res.ok) {
      return { ok: false, error: "নিবন্ধন ব্যর্থ হয়েছে" };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "সার্ভারের সাথে যোগাযোগ করা যায়নি" };
  }
}

export async function signOut(): Promise<void> {
  try {
    await fetch(`${API_URL}/auth/sign-out`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    // ignore
  }
}

export async function getSession(): Promise<Session | null> {
  try {
    const res = await fetch(`${API_URL}/auth/get-session`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.session) return null;
    return {
      user: {
        id: data.session.user.id,
        email: data.session.user.email,
        name: data.session.user.name,
        role: data.session.user.role,
      },
      expiresAt: data.session.expiresAt,
    };
  } catch {
    return null;
  }
}
