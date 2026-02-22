"use client";

import Link from "next/link";
import { GoogleSignIn } from "./GoogleSignIn";
import { useAuth } from "./AuthProvider";

export function LandingClient() {
  const { token, user, setToken } = useAuth();

  return (
    <div className="flex flex-col items-center gap-6">
      {token ? (
        <div className="text-center space-y-4">
          <p className="text-sm text-slate-600">
            Signed in as <span className="font-semibold">{user?.email ?? "Google User"}</span>
          </p>
          <Link
            href="/app"
            className="inline-flex items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-slateblue"
          >
            Go to Resume Tailor
          </Link>
        </div>
      ) : (
        <GoogleSignIn onCredential={setToken} />
      )}
    </div>
  );
}
