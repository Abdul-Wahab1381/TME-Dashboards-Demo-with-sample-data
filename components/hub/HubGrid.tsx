"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  DoorOpen,
  ClipboardList,
  UserCheck,
  ArrowLeftRight,
  Award,
  MessageSquareWarning,
  Backpack,
  CalendarCheck,
  BookOpenCheck,
  BadgeCheck,
  Wallet,
  Ticket,
  TrendingDown,
  HandCoins,
  Receipt,
  LayoutDashboard,
  Users,
  Building2,
  Lock,
  ShieldCheck,
  Loader2,
  ListChecks,
} from "lucide-react";

import { useUserAccess } from "@/components/AuthGuard";
import DynamicGreeting from "@/components/ui/DynamicGreeting";
import InfoTooltip from "@/components/ui/InfoTooltip";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { canAccessDashboard } from "@/lib/access";
import { GROUPS } from "@/lib/hub";
import { resolveTooltipMeta } from "@/lib/tooltip-registry";

const ICONS: Record<string, typeof Users> = {
  GraduationCap,
  DoorOpen,
  ClipboardList,
  UserCheck,
  ArrowLeftRight,
  Award,
  MessageSquareWarning,
  Backpack,
  CalendarCheck,
  BookOpenCheck,
  BadgeCheck,
  Wallet,
  Ticket,
  TrendingDown,
  HandCoins,
  Receipt,
  LayoutDashboard,
  Users,
  Building2,
  ShieldCheck,
};

function AnimatedStatNumber({
  target,
  suffix = "",
}: {
  target: number;
  suffix?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [val, setVal] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let rafId = 0;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          const t0 = performance.now();
          function tick(t: number) {
            const p = Math.min(1, (t - t0) / 1400);
            const current = Math.round(target * (1 - Math.pow(1 - p, 3)));
            setVal(current);
            if (p < 1) {
              rafId = requestAnimationFrame(tick);
            }
          }
          rafId = requestAnimationFrame(tick);
        });
      },
      { threshold: 0.15 },
    );

    io.observe(el);
    return () => {
      io.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [target]);

  return (
    <b ref={ref} className="num">
      {val}
      {suffix}
    </b>
  );
}

const HUB_PRIORITY_ACTIONS: {
  priority: "High" | "Medium" | "Watch";
  domain: string;
  action: string;
  detail: string;
  href: string;
}[] = [
  {
    priority: "High",
    domain: "Finance · Collections",
    action: "Escalate overdue campus fee recovery",
    detail: "Review top unrecovered PKR campus balances, lagging classes, and voided billing adjustments.",
    href: "/recovery",
  },
  {
    priority: "High",
    domain: "Operations · Service Hub",
    action: "Clear departmental ticket SLA backlog",
    detail: "Focus on highest pending queues and tickets waiting 30+ days past SLA turnaround.",
    href: "/dashboards/service-hub",
  },
  {
    priority: "High",
    domain: "Finance · Receivables",
    action: "Chase high-value open fee invoices",
    detail: "Prioritize campuses with the largest unpaid fee balances and audit concession exposure.",
    href: "/dashboards/open-invoices",
  },
  {
    priority: "Medium",
    domain: "Growth · Admissions",
    action: "Close campus admission target gaps",
    detail: "Support targeted campuses below 70% achievement and contain early SOS student exits.",
    href: "/dashboards/admissions",
  },
  {
    priority: "Medium",
    domain: "Growth · Registrations",
    action: "Lift walk-in-to-paid conversion pace",
    detail: "Audit campuses lagging in daily funnel conversion and reconcile manual form counts.",
    href: "/dashboards/daily-registration",
  },
  {
    priority: "Medium",
    domain: "Student Care · Feedback",
    action: "Resolve high-risk parent concerns within 24h",
    detail: "Escalate High-Risk parent callbacks and address top recurring campus complaint categories.",
    href: "/parent-concern",
  },
  {
    priority: "Watch",
    domain: "People · Attendance",
    action: "Review chronic staff absence & low-rate branches",
    detail: "Follow up on campuses with lowest staff presence and employees absent 6+ days.",
    href: "/dashboards/employee-attendance",
  },
  {
    priority: "Watch",
    domain: "People · Turnover",
    action: "Contain regional workforce attrition hotspots",
    detail: "Track leavers vs new joiners and prioritize retention in highest-attrition regions.",
    href: "/turnover",
  },
];

export default function HubGrid() {
  const { profile } = useUserAccess();
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [scrollProgress, setScrollProgress] = useState(0);
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);

  const rigRef = useRef<HTMLDivElement>(null);

  const visibleGroups = useMemo(() => {
    if (!profile || profile.role === "admin") return GROUPS;
    return GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((d) => Boolean(d.href && canAccessDashboard(profile, d.href))),
    })).filter((g) => g.items.length > 0);
  }, [profile]);

  const visiblePriorityActions = useMemo(() => {
    if (!profile) return [];
    if (profile.role === "admin") return HUB_PRIORITY_ACTIONS;
    return HUB_PRIORITY_ACTIONS.filter((item) =>
      canAccessDashboard(profile, item.href),
    );
  }, [profile]);

  const totalCount = useMemo(
    () => visibleGroups.reduce((s, g) => s + g.items.length, 0),
    [visibleGroups],
  );
  const liveCount = useMemo(
    () => visibleGroups.reduce((s, g) => s + g.items.filter((d) => d.live).length, 0),
    [visibleGroups],
  );

  // Dynamically select up to 6 live dashboards from visibleGroups for the 3D orbit
  const orbitDashboards = useMemo(() => {
    const hoFirst = [
      ...visibleGroups.filter((g) => g.key === "ho"),
      ...visibleGroups.filter((g) => g.key !== "ho"),
    ];
    return hoFirst
      .flatMap((g) => g.items)
      .filter((d): d is typeof d & { href: string } => Boolean(d.live && d.href))
      .slice(0, 6);
  }, [visibleGroups]);

  // Flatten accessible dashboards preserving their area/category and global number
  const allDashboards = useMemo(() => {
    let idx = 0;
    return visibleGroups.flatMap((g) =>
      g.items.map((item) => {
        idx += 1;
        return {
          ...item,
          number: idx,
          category: g.name,
          categoryKey: g.key,
        };
      }),
    );
  }, [visibleGroups]);

  const categories = useMemo(
    () => [
      "All",
      `Live Only (${liveCount})`,
      ...visibleGroups.map((g) => g.name),
    ],
    [liveCount, visibleGroups],
  );

  const filteredDashboards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allDashboards.filter((d) => {
      const catOk =
        activeCategory === "All" ||
        (activeCategory.startsWith("Live Only") && Boolean(d.live)) ||
        d.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      const haystack = `${d.name} ${d.desc} ${d.category}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [allDashboards, activeCategory, query]);

  // 3D Orbit pointermove tilt + scroll progress bar + parallax + reveal IntersectionObserver
  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.style.transform = "rotateX(-8deg)";
    }

    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    function handlePointerMove(e: PointerEvent) {
      if (!canHover || e.pointerType !== "mouse" || !rigRef.current) return;
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      rigRef.current.style.transform = `rotateX(${-y * 22 - 8}deg) rotateZ(${x * 6}deg)`;
    }

    function handleScroll() {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const pct = h > 0 ? (window.scrollY / h) * 100 : 0;
      setScrollProgress(Math.min(100, Math.max(0, pct)));
    }

    if (canHover) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      if (canHover) {
        window.removeEventListener("pointermove", handlePointerMove);
      }
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const tipTotal = resolveTooltipMeta("Total Dashboards");
  const tipLive = resolveTooltipMeta("Live Now");
  const tipAreas = resolveTooltipMeta("Areas");
  const tipRefresh = resolveTooltipMeta("Daily Refresh");

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    setNavigatingHref(href);
  };

  return (
    <div className="nx-hub-page">
      {navigatingHref && <div className="nx-route-progress" role="progressbar" aria-label="Loading dashboard" />}
      {/* Top 3px gradient scroll progress bar */}
      <div id="progress" style={{ width: `${scrollProgress}%` }} />

      {/* 1. Sticky Glass Pill Navbar (<nav>) */}
      <div className="nx-nav-wrap">
        <nav className="nx-nav" aria-label="Primary hub navigation">
          <a className="nx-brand" href="#top">
            <span className="nx-brand-logo-wrap">
              <span className="nx-brand-logo-inner">
                <img
                  src="/brand-favicon.png"
                  alt="Northstar Education"
                  width={26}
                  height={26}
                />
              </span>
            </span>
            <span>NSE BI</span>
            <span className="nx-brand-sub">Northstar Education</span>
          </a>

          <div className="nx-links">
            <a href="#about">Overview</a>
            <a href="#dashboards">Dashboards</a>
            {profile?.role === "admin" && (
              <Link href="/admin" prefetch={false}>
                Admin Settings
              </Link>
            )}
          </div>

          <div className="nx-nav-actions">
            <ThemeToggle id="toggle" />
          </div>
        </nav>
      </div>

      {/* 2. Full-Screen 2-Column Hero (<header>) */}
      <header className="nx-hero" id="top">
        <div>
          <div className="nx-pills-row">
            <div className="nx-pill reveal in">
              <span className="nx-dot" /> All systems online · {liveCount} Live
              Dashboards
            </div>
            <DynamicGreeting />
          </div>

          <h1 id="headline" className="nx-h1">
            <span className="word">Every</span>{" "}
            <em className="word" style={{ animationDelay: ".1s" }}>
              dashboard,
            </em>
            <br />
            <span className="word" style={{ animationDelay: ".25s" }}>
              one
            </span>{" "}
            <span className="word" style={{ animationDelay: ".35s" }}>
              place.
            </span>
          </h1>

          <p
            className="nx-lead reveal in"
            style={{ "--d": ".5s" } as React.CSSProperties}
          >
            Northstar Education command center for executive analytics,
            student operations, workforce retention, and financial reports. Jump
            into any live dashboard in a single click — beautifully organised,
            always up to date.
          </p>

          <div
            className="nx-cta reveal in"
            style={{ "--d": ".65s" } as React.CSSProperties}
          >
            <a className="nx-btn pri" href="#dashboards">
              Explore dashboards
            </a>
            <a className="nx-btn" href="#about">
              At a glance
            </a>
          </div>
        </div>

        {/* Interactive 3D Orbiting Scene */}
        <div className="nx-scene">
          <div className="nx-rig" ref={rigRef} id="rig">
            <div className="nx-core" />
            <div className="nx-ring" id="ring">
              {orbitDashboards.map((d, i) => {
                const Icon = ICONS[d.icon] ?? LayoutDashboard;
                const stepDeg = 360 / Math.max(1, orbitDashboards.length);
                return (
                  <Link
                    key={d.name}
                    href={d.href}
                    prefetch={false}
                    onClick={(e) => handleNavClick(e, d.href)}
                    className="nx-face"
                    style={{
                      transform: `rotateY(${i * stepDeg}deg) translateZ(240px)`,
                    }}
                  >
                    <div>
                      <div className="nx-face-icon">
                        <Icon size={20} strokeWidth={2.1} />
                      </div>
                      <div>{d.name}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* 3. "At a glance" Section (#about) */}
      <section id="about" className="nx-section">
        <h2 className="nx-sec-title reveal in">At a glance</h2>
        <p
          className="nx-sec-sub reveal in"
          style={{ "--d": ".08s" } as React.CSSProperties}
        >
          A live snapshot of everything connected to Northstar Education BI
          Hub.
        </p>

        <div className="nx-stats">
          <div
            className="nx-stat reveal in"
            style={{ "--d": ".0s" } as React.CSSProperties}
          >
            <div className="nx-stat-top">
              <AnimatedStatNumber target={totalCount} />
              <InfoTooltip
                title="Total Dashboards"
                whatItShows={tipTotal.whatItShows}
                howCalculated={tipTotal.howCalculated}
              />
            </div>
            <span>Dashboards</span>
          </div>

          <div
            className="nx-stat reveal in"
            style={{ "--d": ".1s" } as React.CSSProperties}
          >
            <div className="nx-stat-top">
              <AnimatedStatNumber target={liveCount} />
              <InfoTooltip
                title="Live Now"
                whatItShows={tipLive.whatItShows}
                howCalculated={tipLive.howCalculated}
              />
            </div>
            <span>Live now</span>
          </div>

          <div
            className="nx-stat reveal in"
            style={{ "--d": ".2s" } as React.CSSProperties}
          >
            <div className="nx-stat-top">
              <AnimatedStatNumber target={GROUPS.length} />
              <InfoTooltip
                title="Areas"
                whatItShows={tipAreas.whatItShows}
                howCalculated={tipAreas.howCalculated}
              />
            </div>
            <span>Areas</span>
          </div>

          <div
            className="nx-stat reveal in"
            style={{ "--d": ".3s" } as React.CSSProperties}
          >
            <div className="nx-stat-top">
              <AnimatedStatNumber target={2} suffix="×" />
              <InfoTooltip
                title="Daily Refresh"
                whatItShows={tipRefresh.whatItShows}
                howCalculated={tipRefresh.howCalculated}
              />
            </div>
            <span>Daily refresh</span>
          </div>
        </div>
      </section>

      {/* 4. "All dashboards" Section (#dashboards) */}
      <section id="dashboards" className="nx-section">
        <h2 className="nx-sec-title reveal in">All dashboards</h2>
        <p
          className="nx-sec-sub reveal in"
          style={{ "--d": ".08s" } as React.CSSProperties}
        >
          Search or filter by category to find what you need instantly.
        </p>

        {visiblePriorityActions.length > 0 && (
          <div
            className="hub-brief-card reveal in"
            style={{ "--d": ".12s" } as React.CSSProperties}
            aria-label="What to Do First — Network Priority Brief"
          >
            <div className="hub-brief-head">
              <div>
                <span className="nextsteps-kicker">
                  <ListChecks size={14} /> WHAT TO DO FIRST • NETWORK PRIORITY BRIEF
                </span>
                <h3 className="hub-brief-title">
                  Cross-Network Priority Action Brief
                </h3>
                <p className="hub-brief-sub">
                  Jump directly into high-impact dashboards across your authorized areas — each opens with live Forecast & Next Steps.
                </p>
              </div>
              <InfoTooltip
                title="Network Priority Brief"
                whatItShows="Consolidated executive entry points ordered by operational urgency across Finance, Operations, Admissions, Student Care, and HR."
                howCalculated="Filtered automatically to only display dashboards authorized for your account role."
              />
            </div>

            <div className="hub-brief-grid">
              {visiblePriorityActions.map((item) => {
                const tone =
                  item.priority === "High"
                    ? "bad"
                    : item.priority === "Medium"
                      ? "warn"
                      : "good";
                const isOpening = navigatingHref === item.href;
                return (
                  <div key={item.href} className="hub-brief-item">
                    <div>
                      <div className="hub-brief-item-top">
                        <span className={`pill ${tone} nextsteps-priority`}>
                          {item.priority}
                        </span>
                        <span className="hub-brief-domain">{item.domain}</span>
                      </div>
                      <div className="hub-brief-action" style={{ marginTop: 8 }}>
                        {item.action}
                      </div>
                      <p className="hub-brief-detail" style={{ marginTop: 4 }}>
                        {item.detail}
                      </p>
                    </div>
                    <Link
                      href={item.href}
                      prefetch={false}
                      onClick={(e) => handleNavClick(e, item.href)}
                      className="hub-brief-link"
                    >
                      {isOpening ? (
                        <>
                          <Loader2 size={13} className="nx-spin" /> Opening…
                        </>
                      ) : (
                        "Open →"
                      )}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div
          className="nx-tools reveal in"
          style={{ "--d": ".15s" } as React.CSSProperties}
        >
          <input
            className="nx-search"
            id="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dashboards…"
            aria-label="Search dashboards"
            autoComplete="off"
          />
          <div id="chips" className="nx-chips">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`nx-chip ${activeCategory === cat ? "on" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {allDashboards.length === 0 ? (
          <div className="nx-empty" id="empty">
            No dashboards assigned yet. Contact your Admin for access.
          </div>
        ) : filteredDashboards.length === 0 ? (
          <div className="nx-empty" id="empty">
            No dashboards match your search.
          </div>
        ) : (
          <div className="nx-grid" id="grid">
            {filteredDashboards.map((d) => {
              const Icon = ICONS[d.icon] ?? LayoutDashboard;
              const titleText = d.name?.trim() || `Dashboard #${d.number}`;
              const tip = resolveTooltipMeta(titleText, d.desc);
              const isOpening = Boolean(d.href && navigatingHref === d.href);

              const handleCardPointerMove = (
                e: React.PointerEvent<HTMLElement>,
              ) => {
                if (e.pointerType !== "mouse") return;
                if (
                  typeof window !== "undefined" &&
                  !window.matchMedia("(hover: hover) and (pointer: fine)").matches
                ) {
                  return;
                }
                const el = e.currentTarget;
                const r = el.getBoundingClientRect();
                const x = (e.clientX - r.left) / r.width;
                const y = (e.clientY - r.top) / r.height;
                el.style.setProperty("--mx", `${x * 100}%`);
                el.style.setProperty("--my", `${y * 100}%`);
                el.style.transition = "transform .12s ease-out";
                el.style.transform = `rotateX(${(0.5 - y) * 8}deg) rotateY(${(x - 0.5) * 10}deg) translateY(-3px)`;
              };

              const handleCardPointerLeave = (
                e: React.PointerEvent<HTMLElement>,
              ) => {
                if (e.pointerType !== "mouse") return;
                const el = e.currentTarget;
                el.style.transition = "transform .35s ease-out";
                el.style.transform = "";
              };

              const innerContent = (
                <>
                  <div className="nx-card-top">
                    <div className="ic">
                      <Icon size={24} strokeWidth={2} />
                    </div>
                    <div className="nx-card-badges">
                      <span className="nx-card-num num">#{d.number}</span>
                      <InfoTooltip
                        title={titleText}
                        whatItShows={tip.whatItShows}
                        howCalculated={tip.howCalculated}
                      />
                    </div>
                  </div>

                  <h3 className="nx-card-title">{titleText}</h3>
                  <p>{d.desc}</p>

                  <div className="meta">
                    <span className="nx-tag">
                      {d.live ? (
                        <span
                          className="nx-dot"
                          style={{ width: 7, height: 7 }}
                        />
                      ) : (
                        <Lock size={11} />
                      )}
                      {d.category}
                    </span>
                    {d.live ? (
                      <span className="go">
                        {isOpening ? (
                          <>
                            <Loader2 size={14} className="nx-spin" /> Opening…
                          </>
                        ) : (
                          "Open →"
                        )}
                      </span>
                    ) : (
                      <span style={{ fontSize: 12, opacity: 0.75 }}>
                        Coming soon
                      </span>
                    )}
                  </div>
                </>
              );

              return d.live && d.href ? (
                <Link
                  key={d.href}
                  href={d.href}
                  prefetch={false}
                  aria-busy={isOpening}
                  className={`nx-card ${isOpening ? "is-loading" : ""}`}
                  onClick={(e) => handleNavClick(e, d.href!)}
                  onPointerMove={handleCardPointerMove}
                  onPointerLeave={handleCardPointerLeave}
                >
                  {innerContent}
                </Link>
              ) : (
                <div
                  key={titleText}
                  className="nx-card coming-soon"
                  aria-disabled="true"
                >
                  {innerContent}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Footer (<footer>) */}
      <footer id="contact" className="nx-footer">
        <div className="nx-big reveal in">Ready when you are.</div>
        <p
          className="reveal in"
          style={{ "--d": ".1s" } as React.CSSProperties}
        >
          © {new Date().getFullYear()} Northstar Education · BI Hub · Built
          for speed and clarity
        </p>
      </footer>
    </div>
  );
}
