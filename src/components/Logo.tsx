import { APP_WORDMARK } from "@/config/app";
import { logo } from "@/design/tokens";
import { cn } from "@/lib/utils";

/** Open ring with an amber dot, plus the wordmark. Geometry and name come from tokens. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-foreground", className)}>
      <svg
        width={logo.markSize}
        height={logo.markSize}
        viewBox="0 0 32 32"
        aria-hidden
        className="shrink-0"
      >
        <circle
          cx="16"
          cy="16"
          r="11"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeDasharray="52 18"
          strokeLinecap="round"
          transform="rotate(-48 16 16)"
        />
        <circle cx="23.4" cy="9.6" r="3.15" fill="var(--primary)" />
      </svg>
      <span
        className="font-display text-xl font-semibold leading-none tracking-tight"
        style={{ letterSpacing: logo.wordmarkTracking }}
      >
        {APP_WORDMARK}
      </span>
    </span>
  );
}
