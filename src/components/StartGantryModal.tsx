import React, { useState, useEffect, useRef } from "react";
import { X, FastForward, Play, Zap } from "lucide-react";

interface StartGantryModalProps {
  isOpen: boolean;
  taskTitle?: string;
  subjectName?: string;
  subjectColor?: string;
  mode?: string;
  plannedMinutes?: number;
  onStart: () => void;
  onCancel: () => void;
}

export const StartGantryModal: React.FC<StartGantryModalProps> = ({
  isOpen,
  taskTitle,
  subjectName,
  subjectColor,
  mode = "focus",
  plannedMinutes = 45,
  onStart,
  onCancel,
}) => {
  // Lit lights count from 0 to 5
  const [litCount, setLitCount] = useState<number>(0);
  const [isLightsOut, setIsLightsOut] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>("INITIALIZING LAUNCH GANTRY");

  const timerRef = useRef<NodeJS.Timeout[]>([]);
  const hasTriggeredStart = useRef<boolean>(false);

  // Subtle web audio beep for gantry lights
  const playBeep = (freq: number = 440, duration: number = 0.08) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Audio not permitted yet or disabled, safe to ignore
    }
  };

  const clearTimers = () => {
    timerRef.current.forEach((t) => clearTimeout(t));
    timerRef.current = [];
  };

  useEffect(() => {
    if (!isOpen) {
      clearTimers();
      setLitCount(0);
      setIsLightsOut(false);
      hasTriggeredStart.current = false;
      return;
    }

    // Reset sequence
    clearTimers();
    setLitCount(0);
    setIsLightsOut(false);
    hasTriggeredStart.current = false;
    setStatusMessage("ARMING STINT GANTRY");

    // Sequence schedule: 1 red light every 500ms
    const t1 = setTimeout(() => {
      setLitCount(1);
      playBeep(440, 0.08);
      setStatusMessage("LIGHT 1 ON · ELIMINATING DISTRACTIONS");
    }, 500);

    const t2 = setTimeout(() => {
      setLitCount(2);
      playBeep(440, 0.08);
      setStatusMessage("LIGHT 2 ON · TARGETING OBJECTIVE");
    }, 1000);

    const t3 = setTimeout(() => {
      setLitCount(3);
      playBeep(440, 0.08);
      setStatusMessage("LIGHT 3 ON · TERMINAL READY");
    }, 1500);

    const t4 = setTimeout(() => {
      setLitCount(4);
      playBeep(440, 0.08);
      setStatusMessage("LIGHT 4 ON · COGNITIVE ENGINES ENGAGED");
    }, 2000);

    const t5 = setTimeout(() => {
      setLitCount(5);
      playBeep(554, 0.10); // Higher tone for full lights
      setStatusMessage("ALL 5 RED LIGHTS ON · HOLD FOR LAUNCH...");
    }, 2500);

    // Authentic F1 randomized hold delay: 1000ms to 2200ms after 5th light
    const randomHold = 1000 + Math.floor(Math.random() * 1200);

    const tOut = setTimeout(() => {
      setLitCount(0);
      setIsLightsOut(true);
      playBeep(880, 0.18); // High pitch fanfare tone for lights out
      setStatusMessage("LIGHTS OUT AND AWAY WE GO!");

      // Dramatic pause to see the lights out effect before transitioning to timer
      const tStart = setTimeout(() => {
        if (!hasTriggeredStart.current) {
          hasTriggeredStart.current = true;
          onStart();
        }
      }, 700);
      timerRef.current.push(tStart);
    }, 2500 + randomHold);

    timerRef.current.push(t1, t2, t3, t4, t5, tOut);

    return () => clearTimers();
  }, [isOpen]);

  // Keyboard shortcut: Escape to abort
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clearTimers();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const handleSkip = () => {
    clearTimers();
    hasTriggeredStart.current = true;
    onStart();
  };

  const handleAbort = () => {
    clearTimers();
    onCancel();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-canvas/90 backdrop-blur-md flex items-center justify-center p-4 select-none animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
    >
      {/* Liquid Glass Gantry Chassis */}
      <div className="w-full max-w-xl rounded-2xl p-6 sm:p-8 space-y-6 text-center relative overflow-hidden backdrop-blur-2xl bg-[#080b12]/92 border border-white/20 shadow-[0_20px_60px_rgba(0,0,0,0.8),inset_0_1px_0_0_rgba(255,255,255,0.25)]">
        {/* Specular sheen */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.08] via-transparent to-transparent pointer-events-none" />

        {/* Top Header & Abort Button */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
            <span className="w-2 h-2 rounded-full bg-[var(--accent-color)] animate-pulse" />
            <span>FIA Formula Stint Launch Gantry</span>
          </div>

          <button
            onClick={handleAbort}
            className="text-ink-muted hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/10"
            title="Cancel start (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Task & Subject Information */}
        <div className="space-y-1.5 py-1 relative z-10">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
              style={{ backgroundColor: subjectColor || "var(--accent-color, #dc2626)" }}
            />
            <span>{subjectName || "General Study"}</span>
            <span className="text-ink-faint">·</span>
            <span className="font-mono text-ink-muted capitalize">{mode} ({plannedMinutes} min)</span>
          </div>

          {taskTitle ? (
            <h2 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight leading-snug px-4 truncate">
              {taskTitle}
            </h2>
          ) : (
            <h2 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
              Focus Study Stint
            </h2>
          )}
        </div>

        {/* Authentic 5-Tower Starting Gantry Rig */}
        <div className="relative rounded-xl p-5 sm:p-7 backdrop-blur-xl bg-[#04060a]/95 border-2 border-[#192233] shadow-inner">
          {/* Top Cross-Beam Gantry Frame */}
          <div className="h-1.5 w-full bg-gradient-to-r from-transparent via-[#2a364d] to-transparent rounded mb-5" />

          {/* 5 Gantry Light Columns */}
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            {[1, 2, 3, 4, 5].map((index) => {
              const isLit = litCount >= index;

              return (
                <div key={index} className="flex flex-col items-center gap-2">
                  {/* Heavy Duty Gantry Tower Housing with Sun Visor Hood */}
                  <div className="w-12 sm:w-16 h-24 sm:h-28 bg-[#090d14] border border-[#1e2738] rounded-lg p-2 flex flex-col items-center justify-between shadow-[0_4px_12px_rgba(0,0,0,0.8)] relative">
                    {/* Sun Hood Visor Cowl */}
                    <div className="w-full h-1.5 bg-[#141b27] rounded-t" />

                    {/* Top Primary Red LED Projector */}
                    <div
                      className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full transition-all duration-150 relative flex items-center justify-center ${
                        isLit
                          ? "scale-105 border-2 border-[#fca5a5]"
                          : isLightsOut
                          ? "border border-line bg-[#07090e]"
                          : "border border-[#18202d] bg-[#0d0708]"
                      }`}
                      style={
                        isLit
                          ? {
                              backgroundColor: "#ff2222",
                              boxShadow:
                                "0 0 25px #ff2222, 0 0 50px rgba(255, 34, 34, 0.85), inset 0 0 10px #ffffff",
                            }
                          : {
                              backgroundColor: "#170607",
                            }
                      }
                    >
                      {/* Inner glowing reflection when lit */}
                      {isLit && (
                        <span className="w-3.5 h-3.5 rounded-full bg-white/70 blur-[1px]" />
                      )}
                      {!isLit && (
                        <span className="w-2 h-2 rounded-full bg-white/[0.03]" />
                      )}
                    </div>

                    {/* Bottom Secondary Indicator LED */}
                    <div
                      className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full transition-all duration-150 ${
                        isLit
                          ? "scale-105 border border-[#fca5a5]"
                          : "border border-[#141b26] bg-[#080a0f]"
                      }`}
                      style={
                        isLit
                          ? {
                              backgroundColor: "#ff2222",
                              boxShadow: "0 0 12px #ff2222",
                            }
                          : {
                              backgroundColor: "#120506",
                            }
                      }
                    />

                    {/* Tower Base Footing */}
                    <div className="w-full h-1 bg-[#101622] rounded-b" />
                  </div>

                  {/* Tower Number */}
                  <span className="text-[10px] font-mono font-semibold text-ink-faint">
                    T{index}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Status Message Display */}
          <div className="mt-6 pt-4 border-t border-[#141b28]">
            <div
              className={`text-sm sm:text-base font-mono font-bold tracking-wider uppercase transition-all duration-200 py-1 px-3 rounded-lg inline-block ${
                isLightsOut
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.4)] animate-pulse"
                  : litCount === 5
                  ? "bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse"
                  : "text-ink-muted"
              }`}
            >
              {statusMessage}
            </div>
          </div>
        </div>

        {/* Action Controls: Cancel & Skip */}
        <div className="flex items-center justify-between pt-2 text-xs relative z-10">
          <button
            onClick={handleAbort}
            className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-ink-muted hover:text-white border border-white/10 rounded-lg transition-colors font-medium"
          >
            Cancel [Esc]
          </button>

          <button
            onClick={handleSkip}
            className="px-5 py-2.5 bg-[var(--accent-color)] hover:opacity-90 text-white rounded-lg transition-all flex items-center gap-2 font-medium shadow-md"
          >
            <span>Launch Stint Now</span>
            <FastForward className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
