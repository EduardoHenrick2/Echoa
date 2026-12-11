import Image from "next/image";
import Link from "next/link";

type EchoaMarkProps = { className?: string };

export function EchoaMark({ className }: EchoaMarkProps) {
  return (
    <span className={`brand-mark${className ? ` ${className}` : ""}`} aria-hidden="true">
      <Image src="/brand/echoa-mark.svg" alt="" width={48} height={48} unoptimized loading="eager" />
    </span>
  );
}

type EchoaBrandProps = {
  href?: string | null;
  className?: string;
  ariaLabel?: string;
};

export function EchoaBrand({ href = "/", className = "brand", ariaLabel }: EchoaBrandProps) {
  const content = <><EchoaMark /><span>Echoa</span></>;
  if (href === null) return <div className={className}>{content}</div>;
  return <Link className={className} href={href} aria-label={ariaLabel}>{content}</Link>;
}
