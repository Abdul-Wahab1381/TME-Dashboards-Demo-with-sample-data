"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

function computeGreeting(now: Date): { greeting: string; dateStr: string } {
  const hour = now.getHours();
  let greeting = "Good Evening, Team!";
  if (hour >= 5 && hour < 12) {
    greeting = "Good Morning, Team!";
  } else if (hour >= 12 && hour < 17) {
    greeting = "Good Afternoon, Team!";
  }

  const dateStr = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return { greeting, dateStr };
}

export default function DynamicGreeting() {
  const [state, setState] = useState<{
    greeting: string;
    dateStr: string;
  } | null>(null);

  useEffect(() => {
    setState(computeGreeting(new Date()));
    const interval = setInterval(() => {
      setState(computeGreeting(new Date()));
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="greeting-pill" aria-live="polite">
      <Sparkles size={14} className="greeting-pill-icon" />
      {state ? (
        <span>
          <b>{state.greeting}</b>{" "}
          <span className="greeting-pill-date">• {state.dateStr}</span>
        </span>
      ) : (
        <span>
          <b>Welcome, Team!</b>{" "}
          <span className="greeting-pill-date">
            • Northstar Education BI Hub
          </span>
        </span>
      )}
    </div>
  );
}

