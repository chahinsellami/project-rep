"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, loadSession, saveSession, type Idea, type Role } from "@/lib/api";
import { IdeaRow } from "@/components/IdeaRow";

export default function Home() {
  const router = useRouter();
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [feedError, setFeedError] = useState("");

  useEffect(() => {
    if (loadSession()) router.replace("/dashboard");
    api.ideas().then(setIdeas).catch(e => setFeedError(e.message));
  }, [router]);

  return (
    <main className="min-h-screen grid lg:grid-cols-[1.15fr_1fr]">
      <section className="bg-sea text-white px-6 sm:px-12 py-10 lg:py-14 flex flex-col">
        <p className="font-display text-xl font-semibold">StartupConnect</p>
        <h1 className="font-display mt-12 lg:mt-20 text-4xl sm:text-5xl xl:text-6xl font-bold leading-[1.05] tracking-tight max-w-[16ch]">
          Ideas from Tunisia, in front of the people who fund them.
        </h1>
        <p className="mt-6 text-lg text-white/80 max-w-[52ch] leading-relaxed">
          Founders post their startup idea. Investors follow the sectors they care about and hear about each
          new idea the moment it is posted.
        </p>

        <div className="mt-12">
          <h2 className="font-display text-lg font-semibold text-white/90">Posted recently</h2>
          <div className="mt-4 space-y-3 max-w-2xl">
            {feedError && <p className="text-white/80">{feedError}</p>}
            {ideas?.length === 0 && <p className="text-white/70">No ideas yet. Be the first founder to post one.</p>}
            {ideas?.slice(0, 3).map(i => <IdeaRow key={i.id} idea={i} dark />)}
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-12 py-12 flex items-center justify-center">
        <AuthForm onDone={() => router.push("/dashboard")} />
      </section>
    </main>
  );
}

function AuthForm({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [role, setRole] = useState<Role>("FOUNDER");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const s = mode === "login" ? await api.login(name, password) : await api.register(name, password, role);
      saveSession(s);
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input = "mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2.5 text-ink focus:border-sea";

  return (
    <form onSubmit={submit} className="w-full max-w-sm">
      <h2 className="font-display text-3xl font-bold">{mode === "login" ? "Welcome back" : "Create your account"}</h2>
      <p className="mt-2 text-muted">
        {mode === "login" ? "New here? " : "Already have an account? "}
        <button type="button" className="text-sea font-medium underline underline-offset-4"
                onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "Create an account" : "Sign in"}
        </button>
      </p>

      {mode === "register" && (
        <fieldset className="mt-8">
          <legend className="text-sm font-medium">I am</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["FOUNDER", "INVESTOR"] as Role[]).map(r => (
              <label key={r} className={`cursor-pointer rounded-md border px-3 py-3 text-sm transition-colors ${role === r ? "border-sea bg-sea/5 text-sea font-medium" : "border-line bg-white"}`}>
                <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
                {r === "FOUNDER" ? "A founder with an idea" : "An investor or company"}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className="block mt-6 text-sm font-medium">
        Name
        <input className={input} value={name} onChange={e => setName(e.target.value)} required autoComplete="username" />
      </label>
      <label className="block mt-4 text-sm font-medium">
        Password
        <input className={input} type="password" value={password} onChange={e => setPassword(e.target.value)}
               required minLength={4} autoComplete={mode === "login" ? "current-password" : "new-password"} />
      </label>

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}

      <button disabled={busy} className="mt-6 w-full rounded-md bg-sea py-3 font-medium text-white hover:bg-sea-deep disabled:opacity-60">
        {busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}
      </button>
      <p className="mt-6 text-sm text-muted">Demo accounts: Sara (founder) and Atlas Ventures (investor), password demo.</p>
    </form>
  );
}
