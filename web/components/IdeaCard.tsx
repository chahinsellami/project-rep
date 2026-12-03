import { Clock, MapPin } from "lucide-react";
import { ago, money, type Idea } from "@/lib/api";
import { Avatar, SectorBadge, StageBadge, ui } from "./ui";

/** One idea: what it is, how far it has gone, how much it needs, and who is behind it. */
export function IdeaCard({ idea, fresh, compact, children, below }: {
  idea: Idea; fresh?: boolean; compact?: boolean;
  /** Small action shown at the right of the footer. */
  children?: React.ReactNode;
  /** Full-width content under the footer, e.g. an open contact form. */
  below?: React.ReactNode;
}) {
  return (
    <article className={`${ui.card} flex flex-col p-5 transition-shadow duration-200 hover:shadow-raised ${fresh ? "arrive" : ""}`}>
      <div className="flex flex-wrap gap-2">
        <SectorBadge sector={idea.sector} />
        <StageBadge stage={idea.stage} />
      </div>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-display text-xl font-semibold tracking-tight">{idea.title}</h3>
        <p className="text-sm text-muted">
          Seeking <span className="font-display text-base font-bold text-ink tabular-nums">{money(idea.fundingNeeded)}</span>
        </p>
      </div>
      <p className={`mt-1.5 text-[15px] leading-relaxed text-muted max-w-prose ${compact ? "line-clamp-3" : ""}`}>{idea.summary}</p>

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <span className="flex items-center gap-2 text-ink font-medium">
              <Avatar name={idea.founderName} size={24} />
              {idea.founderName}
            </span>
            {idea.city && (
              <span className="flex items-center gap-1.5"><MapPin aria-hidden className="size-4" />{idea.city}</span>
            )}
            <span className="flex items-center gap-1.5"><Clock aria-hidden className="size-4" />{ago(idea.createdAt)}</span>
          </div>
          {children}
        </div>
        {below}
      </div>
    </article>
  );
}
