import { APP_NAME } from "@/config/app";
import { brand, logo } from "@/design/tokens";
import { cn } from "@/lib/utils";

/** Text-only wordmark. Geometry and name come from the shared design tokens. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn("font-display text-xl font-semibold tracking-tight text-foreground", className)}
      style={{ letterSpacing: logo.wordmarkTracking }}
    >
      {APP_NAME}
      <span className="text-primary">{brand.wordmarkSuffix}</span>
    </span>
  );
}
