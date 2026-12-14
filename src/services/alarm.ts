/**
 * Plays a short alarm and vibrates where supported.
 * Browser limits: audio needs a prior user gesture (the Start button counts), and
 * vibration only works on Android Chrome, not iOS Safari.
 */
let ctx: AudioContext | null = null;

export function playAlarm(): void {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      ctx = ctx || new Ctor();
      if (ctx.state === "suspended") void ctx.resume();
      const start = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, start + i * 0.4);
        gain.gain.exponentialRampToValueAtTime(0.3, start + i * 0.4 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.4 + 0.3);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start + i * 0.4);
        osc.stop(start + i * 0.4 + 0.32);
      }
    }
  } catch {
    // Audio is best-effort; the on-screen alert still shows.
  }
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([300, 150, 300, 150, 300]);
    }
  } catch {
    // Not supported on this device.
  }
}
