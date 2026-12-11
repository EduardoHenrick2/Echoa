type EchoaMascotProps = { className?: string };

export function EchoaMascot({ className }: EchoaMascotProps) {
  return <div className={["mascot", className].filter(Boolean).join(" ")} aria-hidden="true">
    <span className="mascot-wave">♪</span><span className="mascot-eyes">● ●</span>
    <span className="mascot-mouth">⌣</span><i />
  </div>;
}
