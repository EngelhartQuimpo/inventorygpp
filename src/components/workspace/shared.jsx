"use client";

import Link from "next/link";
import { X } from "lucide-react";

export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <div className="page-header">
      <div>
        {eyebrow ? <p className="page-eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function Dialog({ title, description, onClose, children, wide = false }) {
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`dialog ${wide ? "dialog-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <header className="dialog-header">
          <div><h2 id="dialog-title">{title}</h2>{description ? <p>{description}</p> : null}</div>
          <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={17} /></button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function SearchField({ value, onChange, placeholder }) {
  return <label className="search-field"><span aria-hidden="true">⌕</span><input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label>;
}

export function SelectField({ value, onChange, children, label }) {
  return <label className="select-field"><span className="sr-only">{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{children}</select></label>;
}

export function MetricCard({ label, value, icon: Icon, tone = "blue", detail, href }) {
  const content = (
    <>
      <div><p>{label}</p><strong>{value}</strong>{detail ? <span>{detail}</span> : null}</div>
      <span className={`metric-icon tone-${tone}`}><Icon size={18} strokeWidth={1.8} /></span>
    </>
  );
  return href ? (
    <Link href={href} className="metric-card metric-card-link" aria-label={`${label}: ${value}`}>
      {content}
    </Link>
  ) : (
    <section className="metric-card">{content}</section>
  );
}

export function EmptyState({ title, detail }) {
  return <div className="empty-state"><span className="empty-mark">—</span><strong>{title}</strong><p>{detail}</p></div>;
}