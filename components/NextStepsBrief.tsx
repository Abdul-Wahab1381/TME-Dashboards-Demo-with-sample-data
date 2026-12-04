"use client";

import { AlertCircle, CheckCircle2, Eye, ListChecks } from "lucide-react";
import InfoTooltip from "@/components/ui/InfoTooltip";

export type NextStepPriority = "High" | "Medium" | "Watch";

export interface NextStepItem {
  priority: NextStepPriority;
  action: string;
  detail: string;
  metricTag?: string;
}

export default function NextStepsBrief({
  title = "Next Steps — What to Do First",
  subtitle = "Prioritized actions derived directly from the current filtered view",
  items,
  methodologyTip = "Ranked deterministically from the live filtered dataset by operational impact, variance from target, and urgency. Updates automatically whenever filters change.",
}: {
  title?: string;
  subtitle?: string;
  items: NextStepItem[];
  methodologyTip?: string;
}) {
  return (
    <section
      className="card nextsteps-card"
      aria-label={title}
    >
      <div className="nextsteps-head">
        <div className="nextsteps-head-left">
          <span className="nextsteps-kicker">
            <ListChecks size={14} /> NEXT STEPS • WHAT TO DO FIRST
          </span>
          <p className="nextsteps-sub">{subtitle}</p>
        </div>
        <InfoTooltip
          title="How these actions are prioritized"
          whatItShows={`Highlights the highest-leverage next steps for ${title}.`}
          howCalculated={methodologyTip}
        />
      </div>

      {items.length === 0 ? (
        <div className="nextsteps-empty">
          <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
          <span>No immediate actions flagged for the selected filter range.</span>
        </div>
      ) : (
        <ol className="nextsteps-list">
          {items.map((item, idx) => {
            const tone =
              item.priority === "High"
                ? "bad"
                : item.priority === "Medium"
                  ? "warn"
                  : "good";
            const PriorityIcon =
              item.priority === "High"
                ? AlertCircle
                : item.priority === "Medium"
                  ? ListChecks
                  : Eye;

            return (
              <li key={`${idx}-${item.action}`} className="nextsteps-item">
                <span className="nextsteps-num num" aria-hidden="true">
                  {idx + 1}
                </span>
                <div className="nextsteps-body">
                  <div className="nextsteps-top">
                    <span className={`pill ${tone} nextsteps-priority`}>
                      <PriorityIcon size={12} />
                      <span>{item.priority}</span>
                    </span>
                    <strong className="nextsteps-action">{item.action}</strong>
                  </div>
                  <p className="nextsteps-detail">{item.detail}</p>
                </div>
                {item.metricTag && (
                  <span className="nextsteps-tag num">{item.metricTag}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

