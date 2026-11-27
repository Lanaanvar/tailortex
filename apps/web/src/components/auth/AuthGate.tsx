"use client";

import { useCallback, useEffect, useState } from "react";
import { LogOut, ShieldCheck } from "lucide-react";

import AppShell from "@/components/AppShell";
import GoogleSignIn from "./GoogleSignIn";
import {
  getCurrentUser,
  loginWithGoogle,
  logout,
  type AuthUser,
} from "@/lib/auth-api";

type AuthState = "checking" | "signed-out" | "signed-in" | "error";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>("checking");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const currentUser = await getCurrentUser();

        if (!active) return;

        setUser(currentUser);
        setState(currentUser ? "signed-in" : "signed-out");
      } catch {
        if (!active) return;

        setError("Unable to verify your session.");
        setState("error");
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, []);

  const handleCredential = useCallback(async (credential: string) => {
    setBusy(true);
    setError("");

    try {
      const authenticatedUser = await loginWithGoogle(credential);

      setUser(authenticatedUser);
      setState("signed-in");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }, []);

  async function handleLogout() {
    setBusy(true);
    setError("");

    try {
      await logout();
      setUser(null);
      setState("signed-out");
    } catch {
      setError("Sign-out failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2]">
        <p role="status" className="text-sm text-stone-600">
          Checking your TailorTeX session...
        </p>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F7F6F2] p-6">
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>

        <button
          onClick={() => window.location.reload()}
          className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white"
        >
          Retry connection
        </button>
      </div>
    );
  }

  if (state === "signed-out") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7F6F2] px-5">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E2DB] bg-white p-8 shadow-sm">
          <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
            Personal Resume Workspace
          </p>

          <h1 className="tailortex-display mt-4 text-4xl font-semibold">
            TailorTeX
          </h1>

          <p className="mt-4 text-sm leading-7 text-stone-600">
            Sign in with your authorized Google account to access your resume
            workspace.
          </p>

          <div className="mt-7">
            <GoogleSignIn onCredential={handleCredential} disabled={busy} />
          </div>

          {busy && (
            <p role="status" className="mt-4 text-sm text-stone-500">
              Signing in...
            </p>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {error}
            </p>
          )}

          <p className="mt-8 flex items-center gap-2 text-xs text-stone-500">
            <ShieldCheck className="size-4" />
            Access restricted to the authorized account
          </p>
        </div>
      </main>
    );
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2DB] bg-white px-4 py-3">
        <p className="min-w-0 break-all text-sm text-stone-600">
          Signed in as <strong>{user?.email}</strong>
        </p>

        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm font-medium hover:bg-stone-50 disabled:opacity-50"
        >
          <LogOut className="size-4" />
          Sign Out
        </button>
      </div>

      {error && (
        <p role="alert" className="mb-4 text-sm text-red-600">
          {error}
        </p>
      )}

      {children}
    </AppShell>
  );
}
