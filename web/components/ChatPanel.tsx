"use client";

import { useEffect, useRef, useState } from "react";

export type Contact = { id: string; name: string; about: string };
export type ChatLine = { from: "me" | "them"; text: string; at: number };

/** Private conversations, opened once a founder accepts an investor's request. */
export function ChatPanel({ contacts, lines, unread, onSend, onOpen }: {
  contacts: Contact[];
  lines: Record<string, ChatLine[]>;
  unread: Record<string, number>;
  onSend: (to: string, text: string) => boolean;
  onOpen: (id: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const current = contacts.find(c => c.id === active);

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [lines, active]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !draft.trim()) return;
    if (onSend(active, draft.trim())) setDraft("");
  }

  return (
    <aside className="rounded-xl border border-line bg-white flex flex-col self-start w-full lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)]">
      <div className="px-5 pt-5 pb-3 border-b border-line">
        <h2 className="font-display text-xl font-semibold">Conversations</h2>
        {contacts.length === 0 && (
          <p className="mt-2 text-sm text-muted">
            A conversation opens here when a founder accepts a request.
          </p>
        )}
        <ul className="mt-3 flex flex-wrap gap-2">
          {contacts.map(c => (
            <li key={c.id}>
              <button
                onClick={() => { setActive(c.id); onOpen(c.id); }}
                aria-pressed={active === c.id}
                className={`rounded-full px-3 py-1.5 text-sm border ${active === c.id ? "bg-sea text-white border-sea" : "border-line hover:border-sea"}`}
              >
                {c.name}
                {!!unread[c.id] && active !== c.id && (
                  <span className="ml-2 inline-grid place-items-center min-w-5 h-5 px-1 rounded-full bg-sun text-ink text-xs font-semibold">
                    {unread[c.id]}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {current ? (
        <>
          <p className="px-5 pt-3 text-sm text-muted">About {current.about}</p>
          <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2" aria-live="polite">
            {(lines[current.id] ?? []).length === 0 && <p className="text-sm text-muted">Say hello to {current.name}.</p>}
            {(lines[current.id] ?? []).map((l, i) => (
              <p key={i} className={`max-w-[85%] w-fit rounded-2xl px-3.5 py-2 text-[15px] ${l.from === "me" ? "ml-auto bg-sea text-white rounded-br-sm" : "bg-wash rounded-bl-sm"}`}>
                {l.text}
              </p>
            ))}
            <div ref={end} />
          </div>
          <form onSubmit={send} className="p-3 border-t border-line flex gap-2">
            <label className="sr-only" htmlFor="chat-input">Message to {current.name}</label>
            <input id="chat-input" value={draft} onChange={e => setDraft(e.target.value)} maxLength={2000}
                   placeholder={`Message ${current.name}`}
                   className="flex-1 rounded-md border border-line px-3 py-2 focus:border-sea" />
            <button className="rounded-md bg-sea px-4 font-medium text-white hover:bg-sea-deep">Send</button>
          </form>
        </>
      ) : contacts.length > 0 && (
        <p className="px-5 py-6 text-sm text-muted">Pick a conversation.</p>
      )}
    </aside>
  );
}
