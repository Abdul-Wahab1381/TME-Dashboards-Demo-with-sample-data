"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Info,
  TrendingDown,
  TrendingUp,
  Minus,
} from "lucide-react";
import InfoTooltip from "@/components/ui/InfoTooltip";
import type { SeriesForecastResult } from "@/lib/forecast";

export default function ForecastCard({
  forecast,
}: {
  forecast: SeriesForecastResult;
}) {
  if (!forecast.available) {
    return (
      <section
        className="card forecast-card forecast-unavailable"
        aria-label={`Forecast for ${forecast.metricName}`}
      >
        <div className="forecast-head">
          <span className="forecast-kicker">
            <Compass size={14} /> FORECAST • WHERE ARE WE HEADING
          </span>
          <InfoTooltip
            title="How this forecast is calculated"
            whatItShows={`Projects next-period ${forecast.metricName} from live filtered chronological records.`}
            howCalculated={forecast.formulaExplanation}
          />
        </div>
        <div className="forecast-empty-line">
          <Info size={15} style={{ flexShrink: 0 }} />
          <span>{forecast.reason}</span>
        </div>
      </section>
    );
  }

  const StatusIcon =
    forecast.status === "On Track"
      ? CheckCircle2
      : forecast.status === "At Risk"
        ? AlertTriangle
        : Compass;

  const TrendIcon =
    Math.abs(forecast.deltaPct) < 0.1
      ? Minus
      : forecast.deltaPct > 0
        ? TrendingUp
        : TrendingDown;

  return (
    <section
      className="card forecast-card"
      aria-label={`Forecast for ${forecast.metricName}`}
    >
      <div className="forecast-head">
        <div className="forecast-head-left">
          <span className="forecast-kicker">
            <Compass size={14} /> FORECAST • WHERE ARE WE HEADING
          </span>
          <span className={`pill ${forecast.tone} forecast-status-pill`}>
            <StatusIcon size={13} />
            <span>{forecast.status}</span>
          </span>
        </div>
        <InfoTooltip
          title="How this forecast is calculated"
          whatItShows={`Projects next-period ${forecast.metricName} using the last ${forecast.periodsUsed} live chronological periods.`}
          howCalculated={forecast.formulaExplanation}
        />
      </div>

      <p className="forecast-takeaway">{forecast.takeaway}</p>

      <div className="forecast-grid">
        <div className="forecast-tile">
          <div className="forecast-tile-label">Latest complete period</div>
          <div className="forecast-tile-val num">{forecast.latestFormatted}</div>
          <div className="forecast-tile-sub">
            Latest: {forecast.latestLabel} · {forecast.periodsUsed}-period avg{" "}
            <b className="num">{forecast.trailingAvgFormatted}</b>
          </div>
        </div>

        <div className="forecast-tile forecast-tile-highlight">
          <div className="forecast-tile-label">Projected Next Period</div>
          <div className="forecast-tile-val num">
            {forecast.projectedFormatted}
          </div>
          <div className="forecast-tile-sub">
            {forecast.nextPeriodLabel} · {forecast.method}
          </div>
        </div>

        <div className="forecast-tile">
          <div className="forecast-tile-label">Expected Trajectory</div>
          <div className={`forecast-tile-val forecast-delta ${forecast.tone} num`}>
            <TrendIcon size={18} />
            <span>{forecast.deltaFormatted}</span>
          </div>
          <div className="forecast-tile-sub">
            {forecast.targetNote
              ? forecast.targetNote
              : `vs ${forecast.periodsUsed}-period trailing pace`}
          </div>
        </div>
      </div>
    </section>
  );
}

