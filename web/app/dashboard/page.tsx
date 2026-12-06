"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell, Check, Hourglass, Inbox, LayoutGrid, Lightbulb, LogOut, MessagesSquare, Plus, Search, Send, Wallet, X,
} from "lucide-react";
import { api, money, moneyShort, saveSession, SECTORS, STAGES, useSession, type Idea, type Interest } from "@/lib/api";
import { useLive, type LiveEvent } from "@/lib/useLive";
import { IdeaCard } from "@/components/IdeaCard";
import { ChatPanel, type ChatLine, type Contact } from "@/components/ChatPanel";
import { Avatar, Logo, StatusBadge, ui } from "@/components/ui";

type Toast = { id: number; text: string };

export default function Dashboard() {
  const router = useRouter();
  const session = useSession();
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [interests, setInterests] = useState<Interest[]>([]);
  const [lines, setLines] = useState<Record<string, ChatLine[]>>({});
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, text }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 5000);
  }, []);

  const signOut = useCallback(() => { saveSession(null); router.replace("/"); }, [router]);

  const refresh = useCallback(async () => {
    if (session === undefined) return;
    if (!session) {
      // Visitors without an account can browse every idea.
      api.ideas().then(setIdeas).catch(e => toast((e as Error).message));
      return;
    }
    try {
      const [all, mine] = await Promise.all([api.ideas(), api.interests(session.token)]);
      setIdeas(all);
      setInterests(mine);
    } catch (e) {
      const msg = (e as Error).message;
      // The gateway forgets sessions when it restarts.
      if (msg === "Please log in") signOut();
      else toast(msg);
    }
  }, [session, signOut, toast]);

  // Loading from the gateway is a sync with an external system; state is set after the fetch resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, [refresh]);

  const onEvent = useCallback((e: LiveEvent) => {
    if (e.type === "idea") {
      const idea = e as unknown as Idea;
      setIdeas(list => list.some(i => i.id === idea.id) ? list : [idea, ...list]);
      if (idea.founderId !== session?.user.id) {
        setFresh(f => new Set(f).add(idea.id));
        toast(`New ${SECTORS[idea.sector]?.label ?? ""} idea: ${idea.title}`);
      }
    } else if (e.type === "notification") {
      if (e.status === "PENDING") toast(`${e.investorName} wants to talk about ${e.ideaTitle}`);
      else toast(`${e.founderName} ${e.status === "ACCEPTED" ? "accepted" : "declined"} your request about ${e.ideaTitle}`);
      refresh();
    } else if (e.type === "chat") {
      const from = String(e.from);
      setLines(l => ({ ...l, [from]: [...(l[from] ?? []), { from: "them", text: String(e.text), at: Date.now() }] }));
      setUnread(u => ({ ...u, [from]: (u[from] ?? 0) + 1 }));
    } else if (e.type === "chatError") {
      toast(String(e.error));
    }
  }, [session, refresh, toast]);

  const { sendChat } = useLive(session?.token, onEvent);

  const send = (to: string, text: string) => {
    if (!sendChat(to, text)) { toast("You're offline. Reconnecting…"); return false; }
    setLines(l => ({ ...l, [to]: [...(l[to] ?? []), { from: "me", text, at: Date.now() }] }));
    return true;
  };

  const contacts: Contact[] = useMemo(() => {
    const seen = new Map<string, Contact>();
    for (const i of interests.filter(i => i.status === "ACCEPTED")) {
      const founder = session?.user.role === "FOUNDER";
      const id = founder ? i.investorId : i.founderId;
      if (!seen.has(id)) seen.set(id, { id, name: founder ? i.investorName : i.founderName, about: i.ideaTitle });
    }
    return [...seen.values()];
  }, [interests, session]);

  if (session === undefined) return null;
  if (session === null) return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 h-16 flex items-center gap-4">
          <Logo />
          <Link href="/#account" className={`${ui.btn} ${ui.primary} ml-auto`}>Sign in</Link>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 sm:px-8 py-8">
        <InvestorView token={null} name="" ideas={ideas} fresh={fresh} interests={[]} onChange={refresh} toast={toast} chat={null} />
      </main>
    </div>
  );
  const { user, token } = session;
  const founder = user.role === "FOUNDER";
  const chat = (
    <ChatPanel contacts={contacts} lines={lines} unread={unread} onSend={send}
               onOpen={id => setUnread(u => ({ ...u, [id]: 0 }))} />
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 h-16 flex items-center gap-4">
          <Logo />
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden sm:inline-flex rounded-full bg-sea-tint px-2.5 py-1 text-xs font-semibold text-sea">
              {founder ? "Founder" : "Investor"}
            </span>
            <span className="flex items-center gap-2.5 text-sm font-medium">
              <Avatar name={user.name} size={32} />
              <span className="hidden sm:inline">{user.name}</span>
            </span>
            <button onClick={signOut} className={`${ui.btn} ${ui.ghost} px-2.5`} aria-label="Sign out" title="Sign out">
              <LogOut aria-hidden className="size-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 sm:px-8 py-8">
        {founder
          ? <FounderView token={token} userId={user.id} name={user.name} ideas={ideas} interests={interests}
                         onChange={refresh} toast={toast} chat={chat} />
          : <InvestorView token={token} name={user.name} ideas={ideas} fresh={fresh} interests={interests}
                          onChange={refresh} toast={toast} chat={chat} />}
      </main>

      <div className="fixed bottom-5 right-5 left-5 sm:left-auto z-30 space-y-2" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className="toast-in flex items-start gap-3 sm:w-96 rounded-xl border border-line bg-white p-4 text-sm shadow-raised">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sun-tint text-[#7a5300]"><Bell aria-hidden className="size-4" /></span>
            <p className="pt-1.5">{t.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

type ViewProps = {
  token: string; name: string; ideas: Idea[]; interests: Interest[];
  onChange: () => void; toast: (t: string) => void; chat: React.ReactNode;
};

function greeting(name: string) {
  const h = new Date().getHours();
  return `${h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}, ${name}`;
}

function PageTitle({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-muted">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

type Stat = { icon: React.ElementType; value: string; label: string };

function Stats({ items }: { items: Stat[] }) {
  return (
    <dl className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map(({ icon: Icon, value, label }) => (
        <div key={label} className={`${ui.card} p-4 sm:p-5 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4`}>
          <span className="grid size-10 sm:size-11 shrink-0 place-items-center rounded-lg bg-sea-tint text-sea"><Icon aria-hidden className="size-5" /></span>
          <div className="min-w-0">
            <dd className="font-display text-xl sm:text-2xl font-bold tabular-nums leading-tight whitespace-nowrap">{value}</dd>
            <dt className="text-sm text-muted leading-snug">{label}</dt>
          </div>
        </div>
      ))}
    </dl>
  );
}

function SectionTitle({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight">
      {children}
      {count !== undefined && <span className="rounded-full bg-line px-2 py-0.5 text-xs font-semibold text-muted">{count}</span>}
    </h2>
  );
}

/* ----------------------------------------------------------------------------- Founder */

function FounderView({ token, userId, name, ideas, interests, onChange, toast, chat }: ViewProps & { userId: string }) {
  const [showForm, setShowForm] = useState(false);
  const mine = ideas.filter(i => i.founderId === userId);
  const pending = interests.filter(i => i.status === "PENDING");
  const answered = interests.filter(i => i.status !== "PENDING");
  const accepted = interests.filter(i => i.status === "ACCEPTED").length;

  async function respond(id: string, accept: boolean) {
    try { await api.respond(token, id, accept); onChange(); } catch (e) { toast((e as Error).message); }
  }

  return (
    <>
      <PageTitle
        title={greeting(name)}
        subtitle={pending.length > 0
          ? `${pending.length} ${pending.length === 1 ? "investor is" : "investors are"} waiting for your answer.`
          : "Post ideas, answer investors and chat with the ones you accept."}
        action={
          <button onClick={() => setShowForm(s => !s)} className={`${ui.btn} ${showForm ? ui.secondary : ui.primary}`} aria-expanded={showForm}>
            {showForm ? <><X aria-hidden className="size-4" /> Close</> : <><Plus aria-hidden className="size-4" /> New idea</>}
          </button>
        }
      />
      <Stats items={[
        { icon: Lightbulb, value: String(mine.length), label: mine.length === 1 ? "Idea posted" : "Ideas posted" },
        { icon: Wallet, value: moneyShort(mine.reduce((s, i) => s + i.fundingNeeded, 0)), label: "Asked in total" },
        { icon: Inbox, value: String(interests.length), label: interests.length === 1 ? "Request received" : "Requests received" },
        { icon: MessagesSquare, value: String(accepted), label: accepted === 1 ? "Conversation open" : "Conversations open" },
      ]} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-10 min-w-0">
          {showForm && <PostIdeaForm token={token} onPosted={() => { setShowForm(false); toast("Idea posted. Investors following its sector were notified."); onChange(); }} />}

          <section>
            <SectionTitle count={pending.length}>Requests from investors</SectionTitle>
            {pending.length === 0 && (
              <div className={`${ui.card} mt-4 p-6 flex items-center gap-4 text-muted`}>
                <Inbox aria-hidden className="size-6 shrink-0" />
                <p>No request waiting. When an investor is interested in one of your ideas, it shows up here.</p>
              </div>
            )}
            <ul className="mt-4 space-y-3">
              {pending.map(i => (
                <li key={i.id} className={`${ui.card} p-5`}>
                  <div className="flex flex-wrap items-start gap-4">
                    <Avatar name={i.investorName} size={40} />
                    <div className="flex-1 min-w-[12rem]">
                      <p><span className="font-semibold">{i.investorName}</span> <span className="text-muted">is interested in</span> <span className="font-semibold">{i.ideaTitle}</span></p>
                      {i.message && <p className="mt-2 rounded-lg bg-wash px-3.5 py-2.5 text-[15px] text-ink">{i.message}</p>}
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <button onClick={() => respond(i.id, true)} className={`${ui.btn} ${ui.primary} flex-1 sm:flex-none`}>
                        <Check aria-hidden className="size-4" /> Accept
                      </button>
                      <button onClick={() => respond(i.id, false)} className={`${ui.btn} ${ui.secondary} flex-1 sm:flex-none`}>
                        Decline
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {answered.length > 0 && (
              <ul className={`${ui.card} mt-4 divide-y divide-line`}>
                {answered.map(i => (
                  <li key={i.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <Avatar name={i.investorName} size={28} />
                    <span className="flex-1"><span className="font-medium">{i.investorName}</span> <span className="text-muted">about {i.ideaTitle}</span></span>
                    <StatusBadge status={i.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <SectionTitle count={mine.length}>Your ideas</SectionTitle>
            {mine.length === 0 && (
              <div className={`${ui.card} mt-4 p-8 text-center`}>
                <Lightbulb aria-hidden className="mx-auto size-8 text-sea" />
                <p className="mt-3 font-semibold">You haven&apos;t posted an idea yet</p>
                <p className="mt-1 text-muted">Investors following its sector are notified the moment you post.</p>
                <button onClick={() => setShowForm(true)} className={`${ui.btn} ${ui.primary} mt-5`}><Plus aria-hidden className="size-4" /> Post your first idea</button>
              </div>
            )}
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              {mine.map(idea => {
                const reqs = interests.filter(r => r.ideaId === idea.id);
                const ok = reqs.filter(r => r.status === "ACCEPTED").length;
                return (
                  <IdeaCard key={idea.id} idea={idea} compact>
                    <span className="text-sm font-medium">
                      {reqs.length === 0 ? <span className="text-muted">No requests yet</span>
                        : <>{reqs.length} {reqs.length === 1 ? "request" : "requests"}{ok > 0 && <span className="text-ok">, {ok} accepted</span>}</>}
                    </span>
                  </IdeaCard>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {chat}
          <PitchTips />
        </aside>
      </div>
    </>
  );
}

function PitchTips() {
  const tips = [
    ["The problem first.", "Who has it, and how they cope today."],
    ["Proof it works.", "A prototype, a pilot, first customers: say so and pick the right stage."],
    ["A realistic amount.", "Ask for what the next 12 to 18 months need, not a round number."],
    ["Where you are.", "Investors often prefer startups they can visit, so fill in your city."],
  ];
  return (
    <section className={`${ui.card} p-5`}>
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
        <Lightbulb aria-hidden className="size-5 text-sea" /> What investors look for
      </h2>
      <ul className="mt-4 space-y-3 text-sm leading-relaxed">
        {tips.map(([title, text]) => (
          <li key={title} className="flex gap-2.5">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
            <span><span className="font-semibold">{title}</span> <span className="text-muted">{text}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PostIdeaForm({ token, onPosted }: { token: string; onPosted: () => void }) {
  const [form, setForm] = useState({ title: "", summary: "", sector: "fintech", stage: "idea", city: "", funding: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await api.postIdea(token, {
        title: form.title, summary: form.summary, sector: form.sector, stage: form.stage, city: form.city,
        fundingNeeded: Number(form.funding) || 0,
      });
      onPosted();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className={`${ui.card} p-6`}>
      <h2 className="font-display text-xl font-semibold tracking-tight">Post a new idea</h2>
      <p className="mt-1 text-sm text-muted">Investors who follow the sector get it instantly.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className={`${ui.label} sm:col-span-2`}>Name of the idea
          <input className={ui.input} value={form.title} onChange={set("title")} required maxLength={100} autoFocus />
        </label>
        <label className={`${ui.label} sm:col-span-2`}>What it does
          <textarea className={`${ui.input} min-h-28 resize-y`} value={form.summary} onChange={set("summary")} required maxLength={2000}
                    placeholder="The problem, who has it, and how your idea solves it." />
        </label>
        <label className={ui.label}>Sector
          <select className={ui.input} value={form.sector} onChange={set("sector")}>
            {Object.entries(SECTORS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </label>
        <label className={ui.label}>Stage
          <select className={ui.input} value={form.stage} onChange={set("stage")}>
            {Object.entries(STAGES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label className={ui.label}>City
          <input className={ui.input} value={form.city} onChange={set("city")} required maxLength={40} placeholder="Sfax" />
        </label>
        <label className={ui.label}>Funding needed (TND)
          <input className={ui.input} type="number" min={0} step={1000} value={form.funding} onChange={set("funding")} placeholder="50000" />
        </label>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="mt-6 flex justify-end">
        <button disabled={busy} className={`${ui.btn} ${ui.primary}`}>
          <Send aria-hidden className="size-4" /> {busy ? "Posting…" : "Post idea"}
        </button>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------------------- Investor */

const STAGE_RANK = Object.keys(STAGES);
const SORTS = {
  newest: { label: "Newest", compare: (a: Idea, b: Idea) => b.createdAt - a.createdAt },
  funding: { label: "Most funding asked", compare: (a: Idea, b: Idea) => b.fundingNeeded - a.fundingNeeded },
  stage: { label: "Most advanced", compare: (a: Idea, b: Idea) => STAGE_RANK.indexOf(b.stage) - STAGE_RANK.indexOf(a.stage) },
};

function InvestorView({ token, name, ideas, fresh, interests, onChange, toast, chat }: Omit<ViewProps, "token"> & { token: string | null; fresh: Set<string> }) {
  const [followed, setFollowed] = useState<Set<string>>(new Set());
  const [openFor, setOpenFor] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");
  const q = query.trim().toLowerCase();
  const shown = ideas
    .filter(i => followed.size === 0 || followed.has(i.sector))
    .filter(i => !q || [i.title, i.summary, i.city, i.founderName].some(f => f?.toLowerCase().includes(q)))
    .sort(SORTS[sort].compare);
  const requested = new Map(interests.map(i => [i.ideaId, i.status]));
  const waiting = interests.filter(i => i.status === "PENDING").length;
  const accepted = interests.filter(i => i.status === "ACCEPTED").length;

  const toggle = (k: string) => setFollowed(f => { const n = new Set(f); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  async function contact(ideaId: string) {
    if (!token) return;
    try {
      await api.interest(token, ideaId, message);
      setOpenFor(null); setMessage("");
      toast("Request sent. The founder will be notified.");
      onChange();
    } catch (e) { toast((e as Error).message); }
  }

  return (
    <>
      {token
        ? <PageTitle title={greeting(name)} subtitle="Follow the sectors you invest in. New ideas appear here as soon as they are posted." />
        : <PageTitle title="Startup ideas looking for funding" subtitle="Browse freely. Create an account to message founders or post your own idea." />}
      {token && <Stats items={[
        { icon: LayoutGrid, value: String(ideas.length), label: "Ideas on the platform" },
        { icon: Send, value: String(interests.length), label: interests.length === 1 ? "Request sent" : "Requests sent" },
        { icon: Hourglass, value: String(waiting), label: "Waiting for an answer" },
        { icon: MessagesSquare, value: String(accepted), label: accepted === 1 ? "Conversation open" : "Conversations open" },
      ]} />}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionTitle count={shown.length}>Ideas looking for funding</SectionTitle>
            <p className="text-sm text-muted">{money(shown.reduce((s, i) => s + i.fundingNeeded, 0))} asked in total</p>
          </div>

          <div className={`${ui.card} mt-4 p-4`}>
            <div className="flex flex-col sm:flex-row gap-3">
              <label className="relative flex-1">
                <span className="sr-only">Search ideas</span>
                <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 mt-[3px] -translate-y-1/2 size-4 text-muted" />
                <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                       placeholder="Search by name, description, city or founder" className={`${ui.input} pl-9`} />
              </label>
              <label className="sm:w-52">
                <span className="sr-only">Sort by</span>
                <select value={sort} onChange={e => setSort(e.target.value as keyof typeof SORTS)} className={ui.input}>
                  {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Sectors you follow">
              <span className="mr-1 text-sm text-muted">Sectors:</span>
              {Object.entries(SECTORS).map(([k, s]) => {
                const on = followed.has(k);
                return (
                  <button key={k} onClick={() => toggle(k)} aria-pressed={on}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${on ? "border-ink bg-ink text-white" : "border-line-strong bg-white hover:border-ink"}`}>
                    <span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </button>
                );
              })}
              {followed.size > 0 && (
                <button onClick={() => setFollowed(new Set())} className="text-sm font-medium text-sea underline underline-offset-4 ml-1">Show all</button>
              )}
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {shown.length === 0 && (
              <div className={`${ui.card} p-8 text-center text-muted`}>
                <Search aria-hidden className="mx-auto size-7" />
                <p className="mt-3">
                  {q ? `No idea matches "${query.trim()}".` : "No ideas in these sectors yet. New ones appear here the moment they're posted."}
                </p>
              </div>
            )}
            {shown.map(i => {
              const status = requested.get(i.id);
              const open = openFor === i.id && !status;
              return (
                <IdeaCard key={i.id} idea={i} fresh={fresh.has(i.id)}
                          below={open && (
                            <form onSubmit={e => { e.preventDefault(); contact(i.id); }} className="mt-4 rounded-lg bg-wash p-4">
                              <label className={ui.label} htmlFor={`msg-${i.id}`}>A short note to {i.founderName} <span className="font-normal text-muted">(optional)</span></label>
                              <textarea id={`msg-${i.id}`} autoFocus value={message} onChange={e => setMessage(e.target.value)} maxLength={1000}
                                        placeholder="Why this idea interests you, and what you would like to know."
                                        className={`${ui.input} min-h-20 resize-y`} />
                              <div className="mt-3 flex justify-end gap-2">
                                <button type="button" onClick={() => setOpenFor(null)} className={`${ui.btn} ${ui.ghost}`}>Cancel</button>
                                <button className={`${ui.btn} ${ui.primary}`}><Send aria-hidden className="size-4" /> Send request</button>
                              </div>
                            </form>
                          )}>
                  {!token ? <Link href="/#account" className={`${ui.btn} ${ui.secondary} py-2`}>Sign in to contact</Link>
                    : status ? <StatusBadge status={status} />
                    : !open && (
                      <button onClick={() => { setOpenFor(i.id); setMessage(""); }} className={`${ui.btn} ${ui.primary} py-2`}>
                        Contact founder
                      </button>
                    )}
                </IdeaCard>
              );
            })}
          </div>
        </section>

        {!token ? (
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <section className={`${ui.card} p-5`}>
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <MessagesSquare aria-hidden className="size-5 text-sea" /> Want to talk to a founder?
              </h2>
              <p className="mt-2 text-sm text-muted leading-relaxed">
                Browsing is open to everyone. You need an account to send a request, chat with founders and investors, or post an idea.
              </p>
              <Link href="/#account" className={`${ui.btn} ${ui.primary} mt-4 w-full`}>Sign in or create an account</Link>
            </section>
          </aside>
        ) : (
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {chat}
          <section className={`${ui.card}`}>
            <h2 className="flex items-center gap-2 px-5 pt-5 font-display text-lg font-semibold">
              <Send aria-hidden className="size-5 text-sea" /> Your requests
            </h2>
            {interests.length === 0
              ? <p className="px-5 pt-2 pb-5 text-sm text-muted">Requests you send to founders are listed here with their answer.</p>
              : (
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {interests.map(r => (
                    <li key={r.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                      <Avatar name={r.founderName} size={28} />
                      <span className="flex-1 min-w-0">
                        <span className="block font-medium truncate">{r.ideaTitle}</span>
                        <span className="block text-muted truncate">{r.founderName}</span>
                      </span>
                      <StatusBadge status={r.status} />
                    </li>
                  ))}
                </ul>
              )}
          </section>
        </aside>
        )}
      </div>
    </>
  );
}
