import React, { useEffect, useState } from "react";
import { LayoutDashboard, CheckSquare, Timer, Activity, Trophy, Settings as SettingsIcon, Plus, History, MoreHorizontal, Lock } from "lucide-react";
import { ActiveStint } from "../types";

export type NavTab = "home" | "tasks" | "stints" | "telemetry" | "championship" | "settings";

interface NavigationProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activeStint: ActiveStint | null;
  /** Kept for API compatibility with App; the sidebar no longer uses a drawer. */
  drawerOpen?: boolean;
  setDrawerOpen?: (open: boolean) => void;
  onOpenStintSetup: () => void;
  onOpenRetrospective: () => void;
}

const ITEMS: { id: NavTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: "home", label: "Home", icon: LayoutDashboard },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "stints", label: "Sessions", icon: Timer },
  { id: "telemetry", label: "Insights", icon: Activity },
  { id: "championship", label: "Campaigns", icon: Trophy },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

const NavButton: React.FC<{ active: boolean; onClick: () => void; label: string; Icon: React.FC<{ className?: string }>; live?: boolean; locked?: boolean; compact?: boolean }> = ({ active, onClick, label, Icon, live, locked, compact }) => (
  <button
    onClick={onClick}
    aria-current={active ? "page" : undefined}
    aria-disabled={locked || undefined}
    title={locked ? "Finish or cancel your session to leave" : undefined}
    className={`group relative flex items-center gap-3 rounded-md transition-colors duration-150 ${
      compact ? "flex-col justify-center gap-1 px-2 py-2 flex-1 text-[11px]" : "w-full px-3 py-2 text-sm"
    } ${locked ? "opacity-50 cursor-not-allowed" : ""} ${active ? "text-ink bg-surface-raised" : "text-ink-muted hover:text-ink hover:bg-surface-raised/60"}`}
  >
    <span className="relative">
      <Icon className="w-[18px] h-[18px]" />
      {live && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent" aria-label="Session running" />}
    </span>
    <span>{label}</span>
    {locked && <Lock className="w-3 h-3 ml-auto" aria-label="Locked during session" />}
  </button>
);

export const Navigation: React.FC<NavigationProps> = ({ currentTab, onSelectTab, activeStint, onOpenStintSetup, onOpenRetrospective }) => {
  const live = Boolean(activeStint);
  const [moreOpen, setMoreOpen] = useState(false);
  // While a session runs, only the session screen is reachable. The lock is enforced in App too.
  const go = (tab: NavTab) => {
    if (live && tab !== "stints") return;
    setMoreOpen(false);
    onSelectTab(tab);
  };
  const isLocked = (tab: NavTab) => live && tab !== "stints";
  const moreActive = currentTab === "championship" || currentTab === "settings";
  // The mobile bar is not permanent: it slides away while you scroll down and returns on scroll up.
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY;
        if (y < 40) setHidden(false);
        else if (delta > 6) setHidden(true);
        else if (delta < -6) setHidden(false);
        if (Math.abs(delta) > 6) lastY = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <>
      {/* Desktop / tablet sidebar */}
      <aside className="hidden md:flex w-56 shrink-0 flex-col gap-6 border-r border-line bg-surface px-3 py-5 sticky top-[var(--banner-h,0px)] h-[calc(100vh-var(--banner-h,0px))]">
        <div className="px-3">
          <div className="text-base font-semibold tracking-tight text-ink">Pitlytic</div>
          <div className="text-[11px] text-ink-faint">Study workspace</div>
        </div>

        <nav className="flex flex-col gap-0.5" aria-label="Main">
          {ITEMS.map(item => (
            <NavButton key={item.id} active={currentTab === item.id} onClick={() => go(item.id)} label={item.label} Icon={item.icon} live={live && item.id === "stints"} locked={isLocked(item.id)} />
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-2 px-1">
          <button
            onClick={onOpenStintSetup}
            className="flex items-center justify-center gap-2 rounded-md bg-accent text-accent-fg px-3 py-2 text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Timer className="w-4 h-4" /> {live ? "Open session" : "Start session"}
          </button>
          <button onClick={onOpenRetrospective} className="flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs text-ink-muted hover:text-ink hover:bg-surface-raised transition-colors">
            <History className="w-3.5 h-3.5" /> Log past study
          </button>
        </div>
      </aside>

      {/* Mobile bottom bar */}
      <nav className={`md:hidden fixed bottom-3 inset-x-3 z-40 flex rounded-2xl glass px-1.5 py-1.5 transition-transform duration-300 ease-out ${hidden ? "translate-y-[calc(100%+24px)]" : "translate-y-0"}`} style={{ marginBottom: "env(safe-area-inset-bottom)" }} aria-label="Main">
        {ITEMS.filter(i => i.id !== "championship" && i.id !== "settings").map(item => (
          <NavButton key={item.id} compact active={currentTab === item.id} onClick={() => go(item.id)} label={item.label} Icon={item.icon} live={live && item.id === "stints"} locked={isLocked(item.id)} />
        ))}
        <div className="relative flex-1 flex">
          <NavButton compact active={moreActive} onClick={() => !live && setMoreOpen(o => !o)} label="More" Icon={MoreHorizontal} locked={live} />
          {moreOpen && !live && (
            <div role="menu" className="absolute bottom-full mb-2 right-0 w-44 rounded-xl glass-strong p-1">
              {ITEMS.filter(i => i.id === "championship" || i.id === "settings").map(item => (
                <button key={item.id} role="menuitem" onClick={() => go(item.id)} className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink hover:bg-surface-raised">
                  <item.icon className="w-4 h-4" /> {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <button onClick={onOpenStintSetup} aria-label="Start session" className="flex-1 flex flex-col items-center justify-center gap-1 py-2 text-[11px] text-accent">
          <Plus className="w-[18px] h-[18px]" />
          <span>Start</span>
        </button>
      </nav>
    </>
  );
};
