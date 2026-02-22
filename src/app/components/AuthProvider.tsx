"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type AuthUser = {
  sub: string;
  email?: string | null;
  name?: string | null;
  picture?: string | null;
};

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  setToken: (token: string | null) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const handleSetToken = (nextToken: string | null) => {
    setToken(nextToken);
    if (!nextToken) {
      setUser(null);
    }
  };

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;
    const loadUser = async () => {
      try {
        const res = await fetch("/api/me", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          if (!cancelled) {
            setUser(null);
          }
          return;
        }
        const data = (await res.json()) as AuthUser;
        if (!cancelled) {
          setUser(data);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      }
    };

    void loadUser();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      setToken: handleSetToken,
      signOut: () => handleSetToken(null),
    }),
    [token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
