"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, MessagesSquare, Send } from "lucide-react";
import { Avatar, ui } from "./ui";

export type Contact = { id: string; name: string; about: string };
export type ChatLine = { from: "me" | "them"; text: string; at: number };

const time = (t: number) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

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
  const thread = current ? lines[current.id] ?? [] : [];

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [thread.length, active]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !draft.trim()) return;
    if (onSend(active, draft.trim())) setDraft("");
  }

  if (current) {
    return (
      <section className={`${ui.card} flex flex-col h-[30rem]`} aria-label={`Conversation with ${current.name}`}>
        <div className="flex items-center gap-3 border-b border-line px-3 py-3">
          <button onClick={() => setActive(null)} className={`${ui.btn} ${ui.ghost} px-2 py-2`} aria-label="Back to messages">
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <Avatar name={current.name} size={34} />
          <div className="min-w-0">
            <p className="font-semibold truncate">{current.name}</p>
            <p className="text-xs text-muted truncate">About {current.about}</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 bg-wash/60" aria-live="polite">
          {thread.length === 0 && (
            <p className="mt-10 text-center text-sm text-muted">This is the start of your conversation with {current.name}.</p>
          )}
          {thread.map((l, i) => (
            <div key={i} className={`flex flex-col ${l.from === "me" ? "items-end" : "items-start"}`}>
              <p className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${l.from === "me" ? "bg-sea text-white rounded-br-md" : "bg-white border border-line rounded-bl-md"}`}>
                {l.text}
              </p>
              <span className="mt-1 px-1 text-[11px] text-muted">{time(l.at)}</span>
            </div>
          ))}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
          <label className="sr-only" htmlFor="chat-input">Message to {current.name}</label>
          <input id="chat-input" value={draft} onChange={e => setDraft(e.target.value)} maxLength={2000} autoComplete="off"
                 placeholder={`Message ${current.name}`} className={`${ui.input} mt-0!`} />
          <button className={`${ui.btn} ${ui.primary} px-3`} aria-label="Send message"><Send aria-hidden className="size-4" /></button>
        </form>
      </section>
    );
  }

  return (
    <section className={`${ui.card}`}>
      <h2 className="flex items-center gap-2 px-5 pt-5 font-display text-lg font-semibold">
        <MessagesSquare aria-hidden className="size-5 text-sea" /> Messages
      </h2>
      {contacts.length === 0 ? (
        <p className="px-5 pt-2 pb-5 text-sm text-muted">
          A private conversation opens here when a founder accepts a request.
        </p>
      ) : (
        <ul className="mt-3 border-t border-line divide-y divide-line">
          {contacts.map(c => (
            <li key={c.id}>
              <button onClick={() => { setActive(c.id); onOpen(c.id); }}
                      className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-wash">
                <Avatar name={c.name} size={36} />
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{c.name}</span>
                  <span className="block text-sm text-muted truncate">
                    {(lines[c.id] ?? []).at(-1)?.text ?? `About ${c.about}`}
                  </span>
                </span>
                {!!unread[c.id] && (
                  <span className="grid min-w-6 h-6 place-items-center rounded-full bg-sea px-1.5 text-xs font-semibold text-white"
                        aria-label={`${unread[c.id]} unread`}>
                    {unread[c.id]}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
