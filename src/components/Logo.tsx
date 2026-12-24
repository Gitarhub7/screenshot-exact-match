import { APP_NAME } from "@/config/app";
import { cn } from "@/lib/utils";

/** Text-only wordmark. Replace the inside of this component when a real logo exists. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-xl font-semibold tracking-tight text-foreground", className)}>
      {APP_NAME}
      <span className="text-primary">.</span>
    </span>
  );
}
