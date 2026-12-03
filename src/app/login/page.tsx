"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { readJson } from "@/lib/client-api";
import { Hash, Loader2, Sparkles, ArrowRight, Gamepad2, Mic, Zap } from "lucide-react";

function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <rect width="100" height="100" rx="24" fill="#5865F2" />
      <path
        fill="#fff"
        d="M24 50c0-15 8-24 17-28l4 6c-8 3.4-13 9.4-15.5 17 5.5-2 11.4-3 16.5-3s11 1 16.5 3C60 36.4 55 31.4 47 28l4-6c9 4 17 13 17 28v6c0 5-3 8.5-8 8.5-2.5 0-4.7-1-6.4-3l-2.3-3.2c-6 1.2-12 1.2-18 0l-2.3 3.2c-1.7 2-3.9 3-6.4 3-5 0-8-3.5-8-8.5v-6z"
      />
      <circle cx="38" cy="48" r="3.4" fill="#5865F2" />
      <circle cx="62" cy="48" r="3.4" fill="#5865F2" />
    </svg>
  );
}

function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">(searchParams.get("mode") === "register" ? "register" : "login");
  const [identifier, setIdentifier] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res =
        mode === "login"
          ? await fetch("/api/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ identifier, password }),
            })
          : await fetch("/api/auth/register", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ username, displayName, email, password }),
            });
      const data = await readJson(res);
      if (!res.ok) {
        setError(data.error ?? "Something went sideways. Try again.");
        setBusy(false);
        return;
      }
      router.replace("/app");
      router.refresh();
    } catch {
      setError("Network error — is the server reachable?");
      setBusy(false);
    }
  }

  function fillDemo() {
    setMode("login");
    setIdentifier("nova@concord.app");
    setPassword("concord123");
    setError(null);
  }

  return (
    <div className="flex h-full flex-col justify-center px-6 sm:px-10 lg:px-14 xl:px-20">
      {/* mobile logo */}
      <div className="mb-8 flex items-center gap-3 lg:hidden">
        <LogoMark size={38} />
        <span className="text-xl font-extrabold tracking-tight text-white">concord</span>
      </div>

      <div className="w-full max-w-md">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#f2f3f5]">
          {mode === "login" ? "Welcome back!" : "Create an account"}
        </h1>
        <p className="mt-2 text-[15px] leading-snug text-[#b5bac1]">
          {mode === "login"
            ? "We're so excited to see you again! Fill in your credentials to jump back in."
            : "Join Nebula HQ, the Cozy Café and four communities waiting for you inside."}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "login" ? (
            <div>
              <label className="field-label" htmlFor="identifier">Email or Username</label>
              <input
                id="identifier"
                className="discord-input"
                autoComplete="username"
                autoFocus
                placeholder="nova@concord.app"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="field-label" htmlFor="displayName">Display Name</label>
                  <input
                    id="displayName"
                    className="discord-input"
                    autoComplete="name"
                    autoFocus
                    placeholder="Nova"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="username">Username</label>
                  <input
                    id="username"
                    className="discord-input"
                    autoComplete="off"
                    placeholder="nova_99"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  className="discord-input"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          <div>
            <label className="field-label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="discord-input"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          {error && (
            <div className="rounded-md border border-[#f23f43]/40 bg-[#f23f43]/10 px-3 py-2 text-[13px] font-medium text-[#ff8a8e]">
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className="btn-primary flex w-full items-center justify-center gap-2 py-3 text-[15px]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {mode === "login" ? "Log In" : "Create Account"}
          </button>
        </form>

        <div className="mt-4 text-[13px]">
          {mode === "login" ? (
            <>
              <span className="text-[#949ba4]">Need an account? </span>
              <button onClick={() => { setMode("register"); setError(null); }} className="font-medium text-[#00a8fc] hover:underline">
                Register
              </button>
            </>
          ) : (
            <>
              <span className="text-[#949ba4]">Already have an account? </span>
              <button onClick={() => { setMode("login"); setError(null); }} className="font-medium text-[#00a8fc] hover:underline">
                Log in
              </button>
            </>
          )}
        </div>

        {/* demo credentials */}
        <button
          onClick={fillDemo}
          className="group mt-6 flex w-full items-center justify-between gap-3 rounded-lg border border-[#5865f2]/35 bg-gradient-to-r from-[#5865f2]/15 via-[#5865f2]/8 to-transparent px-4 py-3 text-left transition hover:border-[#5865f2]/60 hover:from-[#5865f2]/25"
        >
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#5865f2]">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="text-[12px] font-bold uppercase tracking-wide text-[#b9c0ff]">Demo access</p>
              <p className="text-[13px] text-[#dbdee1]">nova@concord.app · concord123</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-[#b9c0ff] transition-transform group-hover:translate-x-1" />
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="relative flex h-screen w-screen overflow-hidden bg-[#1e1f22]">
      {/* Ambient backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{ background: "radial-gradient(1000px 600px at -10% 110%, #5865f255 0%, transparent 55%), radial-gradient(900px 500px at 110% -10%, #eb459e44 0%, transparent 55%)" }}
      />

      {/* Left: form */}
      <section className="relative z-10 h-full w-full lg:w-[52%] xl:w-[46%]">
        <Suspense fallback={<div className="h-full" />}>
          <AuthForm />
        </Suspense>
      </section>

      {/* Right: artwork */}
      <section className="relative hidden h-full flex-1 lg:block">
        <img
          src="/images/auth-hero.jpg"
          alt="A glowing floating gaming lounge among clouds under an aurora sky"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#1e1f22] via-[#1e1f22]/25 to-transparent" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#1e1f22]/85 via-transparent to-transparent" />
        <div className="absolute bottom-10 right-10 max-w-md text-right">
          <div className="mb-3 flex items-center justify-end gap-2 text-[13px] font-semibold uppercase tracking-[0.18em] text-[#b9c0ff]">
            <Hash className="h-4 w-4" /> concord
          </div>
          <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-white drop-shadow-lg">
            Where your crew
            <br />
            lives. Talks. Ships.
          </h2>
          <p className="mt-3 text-[15px] leading-snug text-[#dbdee1]/90">
            Servers, voice lounges, midnight builds and launch-day chaos — all in one place.
          </p>
          <div className="mt-5 flex items-center justify-end gap-4 text-[12px] font-medium text-[#b5bac1]">
            <span className="inline-flex items-center gap-1.5"><Gamepad2 className="h-4 w-4 text-[#5865f2]" /> Game nights</span>
            <span className="inline-flex items-center gap-1.5"><Mic className="h-4 w-4 text-[#23a55a]" /> Voice lounges</span>
            <span className="inline-flex items-center gap-1.5"><Zap className="h-4 w-4 text-[#f0b232]" /> Launch day</span>
          </div>
        </div>
      </section>
    </main>
  );
}
