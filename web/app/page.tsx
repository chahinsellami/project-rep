"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, loadSession, money, saveSession, SECTORS, type Idea, type Role } from "@/lib/api";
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
    <main>
      <div className="min-h-screen grid lg:grid-cols-[1.15fr_1fr]">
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

      <section id="account" className="px-6 sm:px-12 py-12 flex items-center justify-center scroll-mt-6">
        <AuthForm onDone={() => router.push("/dashboard")} />
      </section>
      </div>

      {ideas && ideas.length > 0 && <SectorBreakdown ideas={ideas} />}
      <HowItWorks />
      <Faq />

      <footer className="border-t border-line">
        <div className="mx-auto max-w-6xl px-6 sm:px-12 py-8 flex flex-wrap justify-between gap-4 text-sm text-muted">
          <p><span className="font-display font-semibold text-ink">StartupConnect</span>, mini-project for the distributed applications course, FSS 2026–2027.</p>
          <p>Built with Java RMI, JMS, JNDI and TCP sockets.</p>
        </div>
      </footer>
    </main>
  );
}

function SectorBreakdown({ ideas }: { ideas: Idea[] }) {
  const rows = Object.entries(SECTORS)
    .map(([key, s]) => {
      const list = ideas.filter(i => i.sector === key);
      return { key, ...s, count: list.length, funding: list.reduce((sum, i) => sum + i.fundingNeeded, 0) };
    })
    .filter(r => r.count > 0)
    .sort((a, b) => b.funding - a.funding);
  const max = Math.max(...rows.map(r => r.funding), 1);
  const cities = new Set(ideas.map(i => i.city).filter(Boolean)).size;
  const total = ideas.reduce((sum, i) => sum + i.fundingNeeded, 0);

  return (
    <section className="mx-auto max-w-6xl px-6 sm:px-12 py-20 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight max-w-[18ch]">
          What founders are building right now
        </h2>
        <p className="mt-4 text-lg text-muted leading-relaxed max-w-[44ch]">
          {ideas.length} ideas from {cities} {cities === 1 ? "city" : "cities"}, asking for {money(total)} in total.
          Investors pick the sectors they follow and get each new idea in those sectors as soon as it is posted.
        </p>
      </div>
      <ul className="space-y-4 self-center" aria-label="Funding asked per sector">
        {rows.map(r => (
          <li key={r.key}>
            <div className="flex justify-between gap-4 text-sm">
              <span className="font-medium">{r.label}</span>
              <span className="text-muted tabular-nums">{r.count} {r.count === 1 ? "idea" : "ideas"}, {money(r.funding)}</span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-line/60">
              <div className="h-full rounded-full" style={{ width: `${(r.funding / max) * 100}%`, background: r.color }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEPS = {
  founders: [
    ["Post your idea", "Describe it in a few sentences, choose its sector and stage, and say how much funding you need."],
    ["Get requests", "Investors following your sector see it instantly. When one is interested, you get a notification with their note."],
    ["Choose who to talk to", "Accept a request to open a private chat, or decline it. Nobody can message you before you accept."],
  ],
  investors: [
    ["Follow sectors", "Pick the sectors you invest in. Your feed shows only those, and new ideas appear without reloading the page."],
    ["Send a request", "Found something promising? Contact the founder with a short note about why you are interested."],
    ["Talk directly", "Once the founder accepts, a private conversation opens and you can discuss the details in real time."],
  ],
} as const;

function HowItWorks() {
  return (
    <section className="bg-white border-y border-line">
      <div className="mx-auto max-w-6xl px-6 sm:px-12 py-20">
        <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">How it works</h2>
        <div className="mt-10 grid gap-12 md:grid-cols-2">
          {(["founders", "investors"] as const).map(who => (
            <div key={who}>
              <h3 className="font-display text-xl font-semibold">{who === "founders" ? "For founders" : "For investors and companies"}</h3>
              <ol className="mt-6 space-y-6">
                {STEPS[who].map(([title, text], i) => (
                  <li key={title} className="grid grid-cols-[2.25rem_1fr] gap-4">
                    <span aria-hidden className="grid place-items-center size-9 rounded-full bg-sea/10 text-sea font-display font-semibold">{i + 1}</span>
                    <div>
                      <p className="font-semibold">{title}</p>
                      <p className="mt-1 text-muted leading-relaxed max-w-[48ch]">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <a href="#account" className="mt-12 inline-block rounded-md bg-sea px-5 py-3 font-medium text-white hover:bg-sea-deep">
          Sign in or create an account
        </a>
      </div>
    </section>
  );
}

const QUESTIONS = [
  ["Who can see my idea?", "Every visitor sees the latest ideas on this page, and every signed-in investor sees them in their feed. Only post what you are comfortable sharing publicly."],
  ["Can an investor contact me without my approval?", "No. An investor can only send a request with a short note. The private chat opens only after you accept it."],
  ["What happens if I am offline when someone is interested?", "The notification waits for you and appears the next time you sign in."],
  ["Can I post more than one idea?", "Yes. Each idea has its own sector and stage, and requests always say which idea they are about."],
  ["Does it cost anything?", "No. StartupConnect is a student project and has no payments."],
] as const;

function Faq() {
  return (
    <section className="mx-auto max-w-6xl px-6 sm:px-12 py-20 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
      <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Questions</h2>
      <div className="divide-y divide-line border-y border-line">
        {QUESTIONS.map(([q, a]) => (
          <details key={q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {q}
              <span aria-hidden className="text-sea text-xl leading-none transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-muted leading-relaxed max-w-[60ch]">{a}</p>
          </details>
        ))}
      </div>
    </section>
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
