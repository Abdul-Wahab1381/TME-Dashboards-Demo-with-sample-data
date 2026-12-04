import { Lightbulb } from "lucide-react";
import InfoTooltip from "@/components/ui/InfoTooltip";
import {
  resolveTooltipMeta,
  type TooltipMeta,
} from "@/lib/tooltip-registry";
import Reveal from "./Reveal";

/* One chapter of the story: number + question + the decision it supports. */
export default function StorySection({
  step,
  title,
  question,
  decision,
  children,
}: {
  step: number;
  title: string;
  question: string;
  decision?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="section" aria-labelledby={`s${step}`}>
      <Reveal>
        <div className="section-head">
          <div className="section-step">
            <div className="step-no">{step}</div>
            <div>
              <h2 id={`s${step}`} className="section-title">
                {title}
              </h2>
              <p className="section-q">{question}</p>
            </div>
          </div>
          {decision && (
            <div className="decision">
              <Lightbulb size={16} />{" "}
              <span>
                <b>Decision:</b> {decision}
              </span>
            </div>
          )}
        </div>
      </Reveal>
      <Reveal delay={0.08}>{children}</Reveal>
    </section>
  );
}

export function Card({
  title,
  sub,
  decision,
  children,
  right,
  tooltip,
  className,
}: {
  title: string;
  sub?: string;
  decision?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
  tooltip?: TooltipMeta;
  className?: string;
}) {
  const tipMeta = resolveTooltipMeta(title, sub, tooltip);

  return (
    <div className={className ? `card ${className}` : "card"}>
      <div className="card-head">
        <div>
          <h3 className="card-title">{title}</h3>
          {sub && <p className="card-sub">{sub}</p>}
        </div>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            flexShrink: 0,
          }}
        >
          {right}
          <InfoTooltip
            title={title}
            whatItShows={tipMeta.whatItShows}
            howCalculated={tipMeta.howCalculated}
          />
        </div>
      </div>
      {children}
      {decision && (
        <div className="card-decision-cue">
          <Lightbulb size={14} />
          <span>
            <b>Decision:</b> {decision}
          </span>
        </div>
      )}
    </div>
  );
}

export function Insight({ children }: { children: React.ReactNode }) {
  return (
    <div className="insight">
      <Lightbulb size={16} />
      <span>{children}</span>
    </div>
  );
}
