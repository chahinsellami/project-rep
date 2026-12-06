"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, Briefcase, Lightbulb, LockKeyhole, MessagesSquare, Plus } from "lucide-react";
import { api, loadSession, money, moneyShort, saveSession, SECTORS, type Idea, type Role } from "@/lib/api";
import { IdeaCard } from "@/components/IdeaCard";
import { Logo, ui } from "@/components/ui";

type Mode = "login" | "register";

export default function Home() {
  const router = useRouter();
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [feedError, setFeedError] = useState("");
  const [mode, setMode] = useState<Mode>("login");
  const [role, setRole] = useState<Role>("FOUNDER");
  const nameField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (loadSession()) router.replace("/dashboard");
    api.ideas().then(setIdeas).catch(e => setFeedError(e.message));
  }, [router]);

  /** "I have an idea" / "I invest" and the closing call to action all open the sign-up form. */
  function startAs(r: Role | null) {
    if (r) { setRole(r); setMode("register"); } else setMode("login");
    document.getElementById("account")?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => nameField.current?.focus({ preventScroll: true }), 400);
  }

  const total = ideas?.reduce((s, i) => s + i.fundingNeeded, 0) ?? 0;

  return (
    <div className="min-h-screen">
      <div className="relative bg-navy text-white">
        <div className="tiles absolute inset-0" aria-hidden />
        <header className="relative mx-auto max-w-7xl px-6 sm:px-10 py-5 flex items-center gap-8">
          <Logo dark />
          <nav aria-label="Main" className="ml-auto hidden md:flex items-center gap-7 text-sm text-white/80">
            <Link href="/dashboard" className="hover:text-white">Browse ideas</Link>
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#questions" className="hover:text-white">Questions</a>
          </nav>
          <button onClick={() => startAs(null)}
                  className="ml-auto md:ml-0 rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            Sign in
          </button>
        </header>

        <section className="relative mx-auto max-w-7xl px-6 sm:px-10 pt-10 pb-20 lg:pt-16 lg:pb-28 grid gap-14 lg:grid-cols-[1.1fr_1fr] items-center">
          <div>
            {ideas && ideas.length > 0 && (
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-white/90">
                <span aria-hidden className="size-2 rounded-full bg-sun" />
                {ideas.length} ideas are looking for {moneyShort(total)} right now
              </p>
            )}
            <h1 className="mt-6 font-display text-[2.6rem] leading-[1.05] sm:text-6xl font-bold tracking-tight max-w-[15ch]">
              Ideas from Tunisia, in front of the people who fund them.
            </h1>
            <p className="mt-6 text-lg text-white/75 max-w-[50ch] leading-relaxed">
              Founders post their startup idea. Investors follow the sectors they care about and hear about each
              new idea the moment it is posted, then talk to the founder directly.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <button onClick={() => startAs("FOUNDER")} className={`${ui.btn} bg-white text-navy hover:bg-sea-tint px-5 py-3 text-base`}>
                <Lightbulb aria-hidden className="size-5" /> I have an idea
              </button>
              <button onClick={() => startAs("INVESTOR")} className={`${ui.btn} border border-white/35 text-white hover:bg-white/10 px-5 py-3 text-base`}>
                <Briefcase aria-hidden className="size-5" /> I invest in startups
              </button>
            </div>
            <ul className="mt-12 grid gap-4 sm:grid-cols-3 text-sm text-white/75 max-w-2xl">
              <li className="flex gap-2.5"><BellRing aria-hidden className="size-5 shrink-0 text-sun" />Instant alerts by sector</li>
              <li className="flex gap-2.5"><LockKeyhole aria-hidden className="size-5 shrink-0 text-sun" />Founders approve every contact</li>
              <li className="flex gap-2.5"><MessagesSquare aria-hidden className="size-5 shrink-0 text-sun" />Private real-time chat</li>
            </ul>
          </div>

          <div id="account" className="scroll-mt-24 lg:justify-self-end w-full max-w-md">
            <AuthForm mode={mode} setMode={setMode} role={role} setRole={setRole} nameField={nameField}
                      onDone={() => router.push("/dashboard")} />
          </div>
        </section>
      </div>

      <section id="ideas" className="scroll-mt-6 mx-auto max-w-7xl px-6 sm:px-10 py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Posted recently</h2>
            <p className="mt-2 text-muted text-lg">A few of the ideas waiting for an investor.</p>
          </div>
          {ideas && ideas.length > 3 && (
            <button onClick={() => startAs("INVESTOR")} className={`${ui.btn} ${ui.secondary}`}>
              See all {ideas.length} ideas
            </button>
          )}
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {feedError && <p className="text-muted">{feedError}</p>}
          {ideas?.length === 0 && <p className="text-muted">No ideas yet. Be the first founder to post one.</p>}
          {ideas?.slice(0, 6).map(i => <IdeaCard key={i.id} idea={i} compact />)}
        </div>
      </section>

      {ideas && ideas.length > 0 && <SectorBreakdown ideas={ideas} />}
      <HowItWorks onStart={startAs} />
      <Faq />

      <section className="relative overflow-hidden bg-navy text-white">
        <div className="tiles absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-6 sm:px-10 py-16 flex flex-wrap items-center justify-between gap-6">
          <h2 className="font-display text-3xl font-bold tracking-tight max-w-[22ch]">
            Your first investor might already be reading the feed.
          </h2>
          <button onClick={() => startAs("FOUNDER")} className={`${ui.btn} bg-white text-navy hover:bg-sea-tint px-5 py-3 text-base`}>
            <Plus aria-hidden className="size-5" /> Post your idea
          </button>
        </div>
      </section>

      <footer className="bg-white border-t border-line">
        <div className="mx-auto max-w-7xl px-6 sm:px-10 py-8 flex flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <Logo />
          <p>Mini-project for the distributed applications course, FSS 2026–2027. Built with Java RMI, JMS, JNDI and TCP sockets.</p>
        </div>
      </footer>
    </div>
  );
}

function AuthForm({ mode, setMode, role, setRole, nameField, onDone }: {
  mode: Mode; setMode: (m: Mode) => void; role: Role; setRole: (r: Role) => void;
  nameField: React.RefObject<HTMLInputElement | null>; onDone: () => void;
}) {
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

  return (
    <form onSubmit={submit} className="rounded-2xl bg-white text-ink p-7 sm:p-8 shadow-float">
      <div role="group" aria-label="Account" className="grid grid-cols-2 rounded-lg bg-wash p-1 text-sm font-semibold">
        {(["login", "register"] as Mode[]).map(m => (
          <button key={m} type="button" aria-pressed={mode === m}
                  onClick={() => { setMode(m); setError(""); }}
                  className={`rounded-md py-2 transition-colors ${mode === m ? "bg-white shadow-card text-ink" : "text-muted hover:text-ink"}`}>
            {m === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <h2 className="mt-6 font-display text-2xl font-bold tracking-tight">
        {mode === "login" ? "Welcome back" : "Join StartupConnect"}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {mode === "login" ? "Sign in to message founders and investors." : "It takes ten seconds. No email needed."}
      </p>

      {mode === "register" && (
        <fieldset className="mt-5">
          <legend className={ui.label}>I am</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([["FOUNDER", "A founder", Lightbulb], ["INVESTOR", "An investor", Briefcase]] as const).map(([r, label, Icon]) => (
              <label key={r} className={`flex items-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition-colors ${role === r ? "border-sea bg-sea-tint text-sea" : "border-line-strong hover:border-ink"}`}>
                <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
                <Icon aria-hidden className="size-4" /> {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className={`${ui.label} mt-5`}>
        Name
        <input ref={nameField} className={ui.input} value={name} onChange={e => setName(e.target.value)} required autoComplete="username" />
      </label>
      <label className={`${ui.label} mt-4`}>
        Password
        <input className={ui.input} type="password" value={password} onChange={e => setPassword(e.target.value)}
               required minLength={4} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        {mode === "register" && <span className="mt-1 block text-xs font-normal text-muted">At least 4 characters.</span>}
      </label>

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}

      <button disabled={busy} className={`${ui.btn} ${ui.primary} mt-6 w-full py-3 text-base`}>
        {busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}
      </button>
      <p className="mt-5 text-xs text-muted leading-relaxed">
        Demo accounts: <span className="font-medium text-ink">Sara</span> (founder) and{" "}
        <span className="font-medium text-ink">Atlas Ventures</span> (investor), password <span className="font-medium text-ink">demo</span>.
      </p>
    </form>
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
    <section className="bg-white border-y border-line">
      <div className="mx-auto max-w-7xl px-6 sm:px-10 py-20 grid gap-12 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight max-w-[16ch]">
            What founders are building right now
          </h2>
          <p className="mt-4 text-lg text-muted leading-relaxed max-w-[44ch]">
            Investors pick the sectors they follow and get each new idea in those sectors as soon as it is posted.
          </p>
          <dl className="mt-8 grid grid-cols-3 gap-4 max-w-md">
            {[[String(ideas.length), "ideas"], [String(cities), cities === 1 ? "city" : "cities"], [moneyShort(total), "asked"]].map(([v, l]) => (
              <div key={l} className="border-l-2 border-sea pl-3">
                <dd className="font-display text-xl font-bold tabular-nums">{v}</dd>
                <dt className="text-sm text-muted">{l}</dt>
              </div>
            ))}
          </dl>
        </div>
        <ul className="space-y-5 self-center" aria-label="Funding asked per sector">
          {rows.map(r => (
            <li key={r.key}>
              <div className="flex justify-between gap-4 text-sm">
                <span className="font-semibold">{r.label}</span>
                <span className="text-muted tabular-nums">{r.count} {r.count === 1 ? "idea" : "ideas"}, {money(r.funding)}</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-wash">
                <div className="h-full rounded-full" style={{ width: `${(r.funding / max) * 100}%`, background: r.color }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS = {
  FOUNDER: [
    ["Post your idea", "Describe it in a few sentences, choose its sector and stage, and say how much funding you need."],
    ["Get requests", "Investors following your sector see it instantly. When one is interested, you get a notification with their note."],
    ["Choose who to talk to", "Accept a request to open a private chat, or decline it. Nobody can message you before you accept."],
  ],
  INVESTOR: [
    ["Follow sectors", "Pick the sectors you invest in. Your feed shows only those, and new ideas appear without reloading the page."],
    ["Send a request", "Found something promising? Contact the founder with a short note about why you are interested."],
    ["Talk directly", "Once the founder accepts, a private conversation opens and you can discuss the details in real time."],
  ],
} as const;

function HowItWorks({ onStart }: { onStart: (r: Role) => void }) {
  return (
    <section id="how" className="scroll-mt-6 mx-auto max-w-7xl px-6 sm:px-10 py-20">
      <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">How it works</h2>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {(["FOUNDER", "INVESTOR"] as const).map(who => (
          <div key={who} className={`${ui.card} p-7 flex flex-col`}>
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-sea-tint text-sea">
                {who === "FOUNDER" ? <Lightbulb aria-hidden className="size-5" /> : <Briefcase aria-hidden className="size-5" />}
              </span>
              <h3 className="font-display text-xl font-semibold">{who === "FOUNDER" ? "For founders" : "For investors and companies"}</h3>
            </div>
            <ol className="mt-7 space-y-6 border-l border-line ml-5 pl-7">
              {STEPS[who].map(([title, text], i) => (
                <li key={title} className="relative">
                  <span aria-hidden className="absolute -left-[2.7rem] top-0 grid size-7 place-items-center rounded-full bg-white border border-line-strong text-xs font-bold text-sea">{i + 1}</span>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-1 text-muted leading-relaxed">{text}</p>
                </li>
              ))}
            </ol>
            <button onClick={() => onStart(who)} className={`${ui.btn} ${ui.secondary} mt-8 self-start`}>
              {who === "FOUNDER" ? "Create a founder account" : "Create an investor account"}
            </button>
          </div>
        ))}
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
    <section id="questions" className="scroll-mt-6 bg-white border-t border-line">
      <div className="mx-auto max-w-7xl px-6 sm:px-10 py-20 grid gap-10 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Questions</h2>
          <p className="mt-3 text-muted text-lg max-w-[36ch]">What founders and investors usually ask before signing up.</p>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {QUESTIONS.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex list-none items-center justify-between gap-4 font-semibold">
                {q}
                <Plus aria-hidden className="size-5 shrink-0 text-sea transition-transform duration-200 group-open:rotate-45" />
              </summary>
              <p className="mt-3 text-muted leading-relaxed max-w-[60ch]">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
