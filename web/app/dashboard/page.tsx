"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, money, saveSession, SECTORS, STAGES, useSession, type Idea, type Interest } from "@/lib/api";
import { useLive, type LiveEvent } from "@/lib/useLive";
import { IdeaRow } from "@/components/IdeaRow";
import { ChatPanel, type ChatLine, type Contact } from "@/components/ChatPanel";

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

  useEffect(() => {
    if (session === null) router.replace("/");
  }, [session, router]);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, text }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 5000);
  }, []);

  const signOut = useCallback(() => { saveSession(null); router.replace("/"); }, [router]);

  const refresh = useCallback(async () => {
    if (!session) return;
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

  if (!session) return null;
  const { user, token } = session;

  return (
    <div className="min-h-screen">
      <header className="bg-sea text-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 py-4 flex items-center gap-4">
          <p className="font-display text-xl font-semibold">StartupConnect</p>
          <span className="ml-auto text-sm">
            {user.name}, {user.role === "FOUNDER" ? "founder" : "investor"}
          </span>
          <button onClick={signOut} className="text-sm underline underline-offset-4 text-white/80 hover:text-white">Sign out</button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 sm:px-8 py-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {user.role === "FOUNDER"
            ? <FounderView token={token} userId={user.id} ideas={ideas} interests={interests} onChange={refresh} toast={toast} />
            : <InvestorView token={token} ideas={ideas} fresh={fresh} interests={interests} onChange={refresh} toast={toast} />}
        </div>
        <ChatPanel contacts={contacts} lines={lines} unread={unread} onSend={send}
                   onOpen={id => setUnread(u => ({ ...u, [id]: 0 }))} />
      </main>

      <div className="fixed bottom-4 right-4 left-4 sm:left-auto space-y-2 z-10" aria-live="polite">
        {toasts.map(t => (
          <p key={t.id} className="sm:max-w-sm rounded-lg bg-ink text-white px-4 py-3 text-sm shadow-lg border-l-4 border-sun">{t.text}</p>
        ))}
      </div>
    </div>
  );
}

type ViewProps = { token: string; ideas: Idea[]; interests: Interest[]; onChange: () => void; toast: (t: string) => void };

function FounderView({ token, userId, ideas, interests, onChange, toast }: ViewProps & { userId: string }) {
  const mine = ideas.filter(i => i.founderId === userId);
  const pending = interests.filter(i => i.status === "PENDING");
  const answered = interests.filter(i => i.status !== "PENDING");
  const accepted = interests.filter(i => i.status === "ACCEPTED").length;

  async function respond(id: string, accept: boolean) {
    try { await api.respond(token, id, accept); onChange(); } catch (e) { toast((e as Error).message); }
  }

  return (
    <div className="space-y-8">
      <Summary items={[
        [String(mine.length), mine.length === 1 ? "idea posted" : "ideas posted"],
        [money(mine.reduce((s, i) => s + i.fundingNeeded, 0)), "asked in total"],
        [String(interests.length), interests.length === 1 ? "request received" : "requests received"],
        [String(accepted), accepted === 1 ? "conversation open" : "conversations open"],
      ]} />
    <div className="grid gap-10 xl:grid-cols-[340px_minmax(0,1fr)]">
      <div className="space-y-6 h-fit">
        <PostIdeaForm token={token} onPosted={onChange} />
        <PitchTips />
      </div>

      <div className="space-y-10 min-w-0">
        <section>
          <h2 className="font-display text-2xl font-semibold">Requests from investors</h2>
          {pending.length === 0 && <p className="mt-2 text-muted">When an investor is interested in one of your ideas, their request shows up here.</p>}
          <ul className="mt-4 space-y-3">
            {pending.map(i => (
              <li key={i.id} className="rounded-lg border border-line bg-white p-4">
                <p><span className="font-semibold">{i.investorName}</span> is interested in <span className="font-semibold">{i.ideaTitle}</span></p>
                {i.message && <blockquote className="mt-2 border-l-2 border-line pl-3 text-muted">{i.message}</blockquote>}
                <div className="mt-3 flex gap-2">
                  <button onClick={() => respond(i.id, true)} className="rounded-md bg-sea px-4 py-2 text-sm font-medium text-white hover:bg-sea-deep">Accept and chat</button>
                  <button onClick={() => respond(i.id, false)} className="rounded-md border border-line px-4 py-2 text-sm font-medium hover:border-ink">Decline</button>
                </div>
              </li>
            ))}
          </ul>
          {answered.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm text-muted">
              {answered.map(i => (
                <li key={i.id}>
                  {i.investorName}, {i.ideaTitle}:{" "}
                  <span className={i.status === "ACCEPTED" ? "text-olive font-medium" : ""}>{i.status === "ACCEPTED" ? "accepted" : "declined"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-display text-2xl font-semibold">Your ideas</h2>
          {mine.length === 0 && <p className="mt-2 text-muted">You haven&apos;t posted an idea yet. Investors following its sector are notified as soon as you post.</p>}
          <div className="mt-4 space-y-3">
            {mine.map(idea => {
              const reqs = interests.filter(r => r.ideaId === idea.id);
              const ok = reqs.filter(r => r.status === "ACCEPTED").length;
              return (
                <IdeaRow key={idea.id} idea={idea}>
                  <p className="mt-3 text-sm font-medium">
                    {reqs.length === 0 ? <span className="text-muted">No requests yet</span>
                      : <>{reqs.length} {reqs.length === 1 ? "request" : "requests"}{ok > 0 && <span className="text-olive">, {ok} accepted</span>}</>}
                  </p>
                </IdeaRow>
              );
            })}
          </div>
        </section>
      </div>
    </div>
    </div>
  );
}

/** One line of key figures at the top of a dashboard. */
function Summary({ items }: { items: [string, string][] }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3 border-b border-line pb-6">
      {items.map(([value, label]) => (
        <div key={label} className="flex items-baseline gap-2">
          <dt className="sr-only">{label}</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd>
          <span aria-hidden className="text-muted">{label}</span>
        </div>
      ))}
    </dl>
  );
}

function PitchTips() {
  return (
    <section className="rounded-xl border border-line p-5">
      <h2 className="font-display text-lg font-semibold">What investors look for</h2>
      <ul className="mt-3 space-y-2.5 text-sm text-muted leading-relaxed list-disc pl-4">
        <li><span className="text-ink font-medium">The problem first.</span> Who has it, and how they cope today.</li>
        <li><span className="text-ink font-medium">Proof it works.</span> A prototype, a pilot, first customers: say so and pick the right stage.</li>
        <li><span className="text-ink font-medium">A realistic amount.</span> Ask for what the next 12 to 18 months need, not a round number.</li>
        <li><span className="text-ink font-medium">Where you are.</span> Investors often prefer startups they can visit, so fill in your city.</li>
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
      setForm({ ...form, title: "", summary: "", funding: "" });
      onPosted();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  const input = "mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 focus:border-sea";
  return (
    <form onSubmit={submit} className="rounded-xl bg-white border border-line p-5">
      <h2 className="font-display text-2xl font-semibold">Post an idea</h2>
      <label className="block mt-4 text-sm font-medium">Name of the idea
        <input className={input} value={form.title} onChange={set("title")} required maxLength={100} />
      </label>
      <label className="block mt-4 text-sm font-medium">What it does, in a few sentences
        <textarea className={`${input} min-h-28`} value={form.summary} onChange={set("summary")} required maxLength={2000} />
      </label>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium">Sector
          <select className={input} value={form.sector} onChange={set("sector")}>
            {Object.entries(SECTORS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">Stage
          <select className={input} value={form.stage} onChange={set("stage")}>
            {Object.entries(STAGES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">City
          <input className={input} value={form.city} onChange={set("city")} required maxLength={40} placeholder="Sfax" />
        </label>
        <label className="block text-sm font-medium">Funding (TND)
          <input className={input} type="number" min={0} step={1000} value={form.funding} onChange={set("funding")} placeholder="50000" />
        </label>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="mt-5 w-full rounded-md bg-sea py-2.5 font-medium text-white hover:bg-sea-deep disabled:opacity-60">
        {busy ? "Posting…" : "Post idea"}
      </button>
    </form>
  );
}

function InvestorView({ token, ideas, fresh, interests, onChange, toast }: ViewProps & { fresh: Set<string> }) {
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
    try {
      await api.interest(token, ideaId, message);
      setOpenFor(null); setMessage("");
      toast("Request sent. The founder will be notified.");
      onChange();
    } catch (e) { toast((e as Error).message); }
  }

  return (
    <section className="space-y-8">
      <Summary items={[
        [String(ideas.length), ideas.length === 1 ? "idea on the platform" : "ideas on the platform"],
        [String(interests.length), interests.length === 1 ? "request sent" : "requests sent"],
        [String(waiting), "waiting for an answer"],
        [String(accepted), accepted === 1 ? "conversation open" : "conversations open"],
      ]} />

      {interests.length > 0 && (
        <div>
          <h2 className="font-display text-xl font-semibold">Your requests</h2>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
            {interests.map(r => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <span><span className="font-medium">{r.ideaTitle}</span> <span className="text-muted">by {r.founderName}</span></span>
                <span className={r.status === "ACCEPTED" ? "text-olive font-medium" : "text-muted"}>
                  {r.status === "PENDING" ? "Waiting for the founder" : r.status === "ACCEPTED" ? "Accepted, chat open" : "Declined"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-3xl font-semibold">Ideas looking for funding</h2>
        <p className="text-sm text-muted">{shown.length} {shown.length === 1 ? "idea" : "ideas"}, {money(shown.reduce((s, i) => s + i.fundingNeeded, 0))} asked in total</p>
      </div>

      <div className="mt-5 flex flex-col sm:flex-row gap-3">
        <label className="flex-1">
          <span className="sr-only">Search ideas</span>
          <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                 placeholder="Search by name, description, city or founder"
                 className="w-full rounded-md border border-line bg-white px-3 py-2.5 focus:border-sea" />
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          Sort by
          <select value={sort} onChange={e => setSort(e.target.value as keyof typeof SORTS)}
                  className="rounded-md border border-line bg-white px-3 py-2.5 text-ink focus:border-sea">
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-5" role="group" aria-label="Sectors you follow">
        <p className="text-sm text-muted">Follow sectors to filter the feed. Leave all off to see everything.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(SECTORS).map(([k, s]) => {
            const on = followed.has(k);
            return (
              <button key={k} onClick={() => toggle(k)} aria-pressed={on}
                      className="rounded-full border px-3 py-1.5 text-sm font-medium transition-colors"
                      style={on ? { background: s.color, borderColor: s.color, color: "white" } : { borderColor: "var(--color-line)", background: "white" }}>
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {shown.length === 0 && (
          <p className="text-muted">
            {q ? `No idea matches "${query.trim()}".` : "No ideas in these sectors yet. New ones appear here the moment they're posted."}
          </p>
        )}
        {shown.map(i => {
          const status = requested.get(i.id);
          return (
            <IdeaRow key={i.id} idea={i} fresh={fresh.has(i.id)}>
              <div className="mt-3">
                {status ? (
                  <p className={`text-sm font-medium ${status === "ACCEPTED" ? "text-olive" : "text-muted"}`}>
                    {status === "PENDING" ? "Request sent, waiting for the founder" : status === "ACCEPTED" ? "Accepted: open the conversation on the right" : "The founder declined"}
                  </p>
                ) : openFor === i.id ? (
                  <form onSubmit={e => { e.preventDefault(); contact(i.id); }} className="flex flex-col sm:flex-row gap-2">
                    <label className="sr-only" htmlFor={`msg-${i.id}`}>Message to {i.founderName}</label>
                    <input id={`msg-${i.id}`} autoFocus value={message} onChange={e => setMessage(e.target.value)} maxLength={1000}
                           placeholder={`A short note to ${i.founderName} (optional)`}
                           className="flex-1 rounded-md border border-line px-3 py-2 text-sm focus:border-sea" />
                    <div className="flex gap-2">
                      <button className="rounded-md bg-sea px-4 py-2 text-sm font-medium text-white hover:bg-sea-deep">Send request</button>
                      <button type="button" onClick={() => setOpenFor(null)} className="rounded-md px-3 py-2 text-sm text-muted hover:text-ink">Cancel</button>
                    </div>
                  </form>
                ) : (
                  <button onClick={() => { setOpenFor(i.id); setMessage(""); }}
                          className="rounded-md border border-sea px-4 py-2 text-sm font-medium text-sea hover:bg-sea hover:text-white">
                    Contact founder
                  </button>
                )}
              </div>
            </IdeaRow>
          );
        })}
      </div>
      </div>
    </section>
  );
}

const STAGE_RANK = Object.keys(STAGES);
const SORTS = {
  newest: { label: "Newest", compare: (a: Idea, b: Idea) => b.createdAt - a.createdAt },
  funding: { label: "Most funding asked", compare: (a: Idea, b: Idea) => b.fundingNeeded - a.fundingNeeded },
  stage: { label: "Most advanced", compare: (a: Idea, b: Idea) => STAGE_RANK.indexOf(b.stage) - STAGE_RANK.indexOf(a.stage) },
};
