import { useMemo, useSyncExternalStore } from "react";

// Client for the Java gateway (REST). Every call ends up as an RMI call on IdeaService.
export const GATEWAY = process.env.NEXT_PUBLIC_GATEWAY ?? "http://localhost:8080";

export type Role = "FOUNDER" | "INVESTOR";
export type User = { id: string; name: string; role: Role };
export type Session = { token: string; user: User };
export type Idea = {
  id: string; founderId: string; founderName: string; title: string; summary: string;
  sector: string; stage: string; city: string; fundingNeeded: number; createdAt: number;
};
export type NewIdea = Pick<Idea, "title" | "summary" | "sector" | "stage" | "city" | "fundingNeeded">;
export type Interest = {
  id: string; ideaId: string; ideaTitle: string; investorId: string; investorName: string;
  founderId: string; founderName: string; message: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED"; createdAt: number;
};

export const SECTORS: Record<string, { label: string; color: string }> = {
  fintech: { label: "Fintech", color: "#2D6CDF" },
  health: { label: "Health", color: "#D64550" },
  edtech: { label: "Edtech", color: "#8E5BD9" },
  agritech: { label: "Agritech", color: "#5E6B2F" },
  greentech: { label: "Greentech", color: "#2E9E6B" },
  ecommerce: { label: "E-commerce", color: "#E07A1F" },
  ai: { label: "AI", color: "#0E8A9A" },
  other: { label: "Other", color: "#6B7280" },
};

/** Ordered from the earliest stage to the most advanced. */
export const STAGES: Record<string, string> = {
  idea: "Just an idea",
  prototype: "Prototype",
  customers: "First customers",
  revenue: "Making revenue",
};

export const money = (n: number) => `${n.toLocaleString("fr-FR")} TND`;

/** Short form for totals: 1 610 000 becomes "1,6 M TND". */
export const moneyShort = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M TND`
    : n >= 10_000 ? `${Math.round(n / 1000)} k TND` : money(n);

export const ago = (t: number) => {
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const days = Math.floor(s / 86400);
  if (days < 7) return days === 1 ? "yesterday" : `${days} days ago`;
  return new Date(t).toLocaleDateString("fr-FR");
};

const KEY = "startupconnect.session";
export const saveSession = (s: Session | null) =>
  s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY);
export const loadSession = (): Session | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; }
};

/** Session from localStorage: undefined while server-rendering, null when signed out. */
export function useSession(): Session | null | undefined {
  const raw = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(KEY),
    () => undefined,
  );
  return useMemo(() => {
    if (raw === undefined) return undefined;
    try { return JSON.parse(raw ?? "null"); } catch { return null; }
  }, [raw]);
}

async function call<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(GATEWAY + "/api" + path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new Error("Can't reach the gateway on " + GATEWAY + ". Is it running?");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as T;
}

const post = <T,>(path: string, data: unknown, token?: string) =>
  call<T>(path, { method: "POST", body: JSON.stringify(data) }, token);

export const api = {
  register: (name: string, password: string, role: Role) => post<Session>("/register", { name, password, role }),
  login: (name: string, password: string) => post<Session>("/login", { name, password }),
  ideas: (sector?: string) => call<Idea[]>("/ideas" + (sector ? `?sector=${encodeURIComponent(sector)}` : "")),
  postIdea: (token: string, idea: NewIdea) => post<Idea>("/ideas", idea, token),
  interest: (token: string, ideaId: string, message: string) =>
    post<Interest>(`/ideas/${ideaId}/interest`, { message }, token),
  interests: (token: string) => call<Interest[]>("/interests", {}, token),
  respond: (token: string, id: string, accept: boolean) => post<Interest>(`/interests/${id}/respond`, { accept }, token),
};
