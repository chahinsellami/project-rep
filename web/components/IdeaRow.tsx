import { ago, money, SECTORS, STAGES, type Idea } from "@/lib/api";

const STAGE_ORDER = Object.keys(STAGES);

/** One idea in a feed. The left bar's color is the sector; the dots show how far the startup has gone. */
export function IdeaRow({ idea, fresh, dark, children }: {
  idea: Idea; fresh?: boolean; dark?: boolean; children?: React.ReactNode;
}) {
  const sector = SECTORS[idea.sector] ?? SECTORS.other;
  const step = STAGE_ORDER.indexOf(idea.stage);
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
      <div className={`mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm ${dark ? "text-white/60" : "text-muted"}`}>
        {step >= 0 && (
          <span className="flex items-center gap-2" title={`Stage: ${STAGES[idea.stage]}`}>
            <span aria-hidden className="flex gap-1">
              {STAGE_ORDER.map((s, i) => (
                <span key={s} className={`size-1.5 rounded-full ${i <= step ? (dark ? "bg-white" : "bg-ink") : (dark ? "bg-white/25" : "bg-line")}`} />
              ))}
            </span>
            {STAGES[idea.stage]}
          </span>
        )}
        <span>
          <span style={{ color: dark ? undefined : sector.color }} className="font-medium">{sector.label}</span>
          {idea.city ? `, ${idea.city}` : ""}
        </span>
        <span>{idea.founderName}, {ago(idea.createdAt)}</span>
      </div>
      {children}
    </article>
  );
}
