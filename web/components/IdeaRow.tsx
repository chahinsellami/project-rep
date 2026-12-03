import { ago, money, SECTORS, type Idea } from "@/lib/api";

/** One idea in a feed. The left bar's color is the sector. */
export function IdeaRow({ idea, fresh, dark, children }: {
  idea: Idea; fresh?: boolean; dark?: boolean; children?: React.ReactNode;
}) {
  const sector = SECTORS[idea.sector] ?? SECTORS.other;
  return (
    <article
      className={`relative pl-5 pr-4 py-4 rounded-lg ${dark ? "bg-white/8" : "bg-white border border-line"} ${fresh ? "arrive" : ""}`}
    >
      <span aria-hidden className="absolute left-0 top-3 bottom-3 w-1 rounded-full" style={{ background: sector.color }} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className={`font-display text-lg font-semibold ${dark ? "text-white" : "text-ink"}`}>{idea.title}</h3>
        <span className={`text-sm font-medium tabular-nums ${dark ? "text-white/80" : "text-ink"}`}>
          {money(idea.fundingNeeded)}
        </span>
      </div>
      <p className={`mt-1 text-[15px] leading-relaxed max-w-prose ${dark ? "text-white/75" : "text-muted"}`}>{idea.summary}</p>
      <p className={`mt-2 text-sm ${dark ? "text-white/60" : "text-muted"}`}>
        <span style={{ color: dark ? undefined : sector.color }} className="font-medium">{sector.label}</span>
        {", by "}{idea.founderName}{", "}{ago(idea.createdAt)}
      </p>
      {children}
    </article>
  );
}
