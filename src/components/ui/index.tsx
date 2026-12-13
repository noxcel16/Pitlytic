import React from "react";

/** Page header: a small mono eyebrow, a serif title, and optional actions. No card around it. */
export const PageHeader: React.FC<{ eyebrow?: string; title: string; description?: string; actions?: React.ReactNode }> = ({ eyebrow, title, description, actions }) => (
  <header className="flex flex-wrap items-end justify-between gap-4 pb-6">
    <div className="min-w-0 space-y-1.5">
      {eyebrow && <p className="font-mono text-[11px] tracking-wide text-ink-faint">{eyebrow}</p>}
      <h1 className="font-serif text-[34px] leading-tight text-ink">{title}</h1>
      {description && <p className="text-sm text-ink-muted max-w-xl">{description}</p>}
    </div>
    {actions && <div className="flex items-center gap-2">{actions}</div>}
  </header>
);

/** A section is a heading with a hairline rule. Content sits below it, not inside a box. */
export const Section: React.FC<{ title: string; meta?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ title, meta, action, children, className = "" }) => (
  <section className={`space-y-3 ${className}`}>
    <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
      <div className="flex items-baseline gap-3 min-w-0">
        <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
        {meta && <span className="font-mono text-[11px] text-ink-faint truncate">{meta}</span>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "quiet" | "ghost" | "danger"; size?: "sm" | "md" }> = ({ variant = "quiet", size = "md", className = "", ...rest }) => {
  const base = "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors duration-150 disabled:opacity-40 disabled:pointer-events-none";
  const sizes = size === "sm" ? "h-7 px-2.5 text-xs" : "h-9 px-3.5 text-sm";
  const variants = {
    primary: "bg-accent text-accent-fg hover:opacity-90",
    quiet: "bg-surface-raised text-ink hover:bg-line",
    ghost: "text-ink-muted hover:text-ink hover:bg-surface-raised",
    danger: "text-danger hover:bg-danger/10",
  };
  return <button {...rest} className={`${base} ${sizes} ${variants[variant]} ${className}`} />;
};

export const Empty: React.FC<{ title: string; children?: React.ReactNode }> = ({ title, children }) => (
  <div className="py-8 space-y-2">
    <p className="text-sm text-ink">{title}</p>
    {children && <div className="text-sm text-ink-muted max-w-md">{children}</div>}
  </div>
);

export const Mono: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <span className={`font-mono tabular-nums ${className}`}>{children}</span>
);

export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; width?: string }> = ({ title, onClose, children, width = "max-w-md" }) => (
  <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${width} glass-strong rounded-xl`}>
      <div className="px-5 pt-5 pb-3 border-b border-line">
        <h3 className="font-serif text-xl text-ink">{title}</h3>
      </div>
      <div className="p-5">{children}</div>
    </div>
  </div>
);
