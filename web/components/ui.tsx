import { SECTORS, STAGES } from "@/lib/api";

/** Logo mark: the eight-point star of the background tiles, with a sun at its heart. */
export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg aria-hidden width="30" height="30" viewBox="0 0 32 32" className="shrink-0">
        <rect width="32" height="32" rx="8" fill={dark ? "#ffffff" : "var(--color-navy)"} />
        <g fill="none" stroke={dark ? "var(--color-navy)" : "#ffffff"} strokeWidth="1.6">
          <rect x="9.5" y="9.5" width="13" height="13" />
          <rect x="9.5" y="9.5" width="13" height="13" transform="rotate(45 16 16)" />
        </g>
        <circle cx="16" cy="16" r="2.6" fill="var(--color-sun)" />
      </svg>
      <span className={`font-display text-lg font-bold tracking-tight ${dark ? "text-white" : "text-ink"}`}>
        StartupConnect
      </span>
    </span>
  );
}

const AVATAR_COLORS = ["#1f4fa3", "#0e6e7e", "#7a3fb8", "#a33a1f", "#2f6a2c", "#8a5a00", "#3a4a63"];

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const color = AVATAR_COLORS[[...name].reduce((h, c) => h + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return (
    <span aria-hidden className="inline-grid shrink-0 place-items-center rounded-full font-semibold text-white"
          style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}>
      {initials}
    </span>
  );
}

export function SectorBadge({ sector }: { sector: string }) {
  const s = SECTORS[sector] ?? SECTORS.other;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-medium text-ink">
      <span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

const STAGE_ORDER = Object.keys(STAGES);

export function StageBadge({ stage }: { stage: string }) {
  const step = STAGE_ORDER.indexOf(stage);
  if (step < 0) return null;
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-wash px-2.5 py-0.5 text-xs font-medium text-muted">
      <span aria-hidden className="flex gap-0.5">
        {STAGE_ORDER.map((s, i) => (
          <span key={s} className={`h-1.5 w-2.5 rounded-full ${i <= step ? "bg-sea" : "bg-line-strong"}`} />
        ))}
      </span>
      {STAGES[stage]}
    </span>
  );
}

export function StatusBadge({ status }: { status: "PENDING" | "ACCEPTED" | "DECLINED" }) {
  const style = {
    PENDING: "bg-sun-tint text-[#7a5300]",
    ACCEPTED: "bg-ok-tint text-ok",
    DECLINED: "bg-wash text-muted",
  }[status];
  const label = { PENDING: "Waiting", ACCEPTED: "Accepted", DECLINED: "Declined" }[status];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${style}`}>{label}</span>;
}

/** Shared class names, so every button and field looks the same. */
export const ui = {
  btn: "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors duration-150 disabled:opacity-60",
  primary: "bg-sea text-white hover:bg-sea-deep",
  secondary: "border border-line-strong bg-white text-ink hover:border-ink hover:bg-wash",
  ghost: "text-muted hover:text-ink hover:bg-wash",
  input: "mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink placeholder:text-muted/70 transition-colors focus:border-sea focus:outline-none focus:ring-3 focus:ring-sea/15",
  label: "block text-sm font-medium text-ink",
  card: "rounded-xl border border-line bg-white shadow-card",
};
