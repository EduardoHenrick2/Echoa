import Link from "next/link";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import styles from "./pixel-ui.module.css";

type PixelPanelProps = HTMLAttributes<HTMLElement> & { as?: "section" | "article" | "div"; inset?: boolean };

export function PixelPanel({ as = "section", inset = false, className, ...props }: PixelPanelProps) {
  const Component = as;
  return <Component {...props} className={[styles.panel, inset && styles.inset, className].filter(Boolean).join(" ")} />;
}

type PixelButtonProps =
  | { href: string; children: ReactNode; variant?: "primary" | "secondary"; className?: string; "aria-label"?: string }
  | ({ href?: undefined; variant?: "primary" | "secondary"; className?: string } & ButtonHTMLAttributes<HTMLButtonElement>);

export function PixelButton(props: PixelButtonProps) {
  const buttonClassName = [styles.button, props.variant === "secondary" && styles.secondary, props.className].filter(Boolean).join(" ");
  if (props.href) return <Link href={props.href} className={buttonClassName} aria-label={props["aria-label"]}>{props.children}</Link>;
  const buttonProps = { ...props } as ButtonHTMLAttributes<HTMLButtonElement> & { href?: string; variant?: string };
  delete buttonProps.href;
  delete buttonProps.variant;
  delete buttonProps.className;
  return <button {...buttonProps} className={buttonClassName} />;
}

export function PixelProgress({ value, max = 100, label, valueText, className }: {
  value: number; max?: number; label: string; valueText?: string; className?: string;
}) {
  const bounded = Math.max(0, Math.min(max, value));
  return <div className={[styles.progress, className].filter(Boolean).join(" ")} role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={max} aria-valuenow={bounded} aria-valuetext={valueText}>
    <span aria-hidden="true" style={{ width: `${max ? bounded / max * 100 : 0}%` }} />
  </div>;
}

export function PixelBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "cyan" | "success" | "warning" }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}

export function PixelIcon({ children, label, tone = "cyan" }: {
  children: ReactNode; label?: string; tone?: "cyan" | "blue" | "violet" | "muted";
}) {
  return <span className={`${styles.icon} ${styles[`icon${tone[0].toUpperCase()}${tone.slice(1)}`]}`}>
    {label ? <span role="img" aria-label={label}>{children}</span> : <span aria-hidden="true">{children}</span>}
  </span>;
}

export function PixelSectionHeader({ eyebrow, title, description, icon, action, headingLevel = "h2" }: {
  eyebrow?: string; title: string; description?: string; icon?: ReactNode; action?: ReactNode; headingLevel?: "h1" | "h2";
}) {
  const Heading = headingLevel;
  return <header className={styles.sectionHeader}>
    {icon && <span className={styles.sectionIcon} aria-hidden="true">{icon}</span>}
    <div className={styles.sectionCopy}>{eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
      <Heading>{title}</Heading>{description && <p className={styles.description}>{description}</p>}</div>
    {action && <div className={styles.sectionAction}>{action}</div>}
  </header>;
}

export function PixelEmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <section className={styles.state} role="status" aria-live="polite"><span className={styles.stateGlyph} aria-hidden="true">□</span>
    <h2>{title}</h2>{children && <p>{children}</p>}{action}</section>;
}

export function PixelLoadingState({ label }: { label: string }) {
  return <p className={styles.loading} role="status"><span aria-hidden="true" />{label}</p>;
}

export function PixelErrorState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <section className={`${styles.state} ${styles.error}`} role="alert"><span className={styles.stateGlyph} aria-hidden="true">!</span>
    <h2>{title}</h2><p>{children}</p>{action}</section>;
}
