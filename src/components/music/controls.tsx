import {
  type Key,
  type Mode,
  type Naming,
  allKeys,
  formatKey,
  formatNote,
  keyId,
} from "@/music/core/theory";
import {
  GUITAR_TYPES,
  GUITAR_TYPE_IDS,
  type GuitarType,
  positionLabel,
} from "@/music/guitar/fretboard";
import { cn } from "@/lib/utils";
import { levelRingColor } from "@/lib/exercises";

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-8 rounded-lg border px-2.5 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-secondary hover:border-primary/60",
      )}
    >
      {children}
    </button>
  );
}

/** Compact segmented control. "switch" joins the options in one track. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  className,
  disabled = false,
  variant = "default",
}: {
  options: { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  disabled?: boolean;
  /** "switch" joins the options in one track for a page-level mode choice. */
  variant?: "default" | "switch";
}) {
  if (variant === "switch") {
    return (
      <div
        role="group"
        aria-label={label}
        className={cn(
          "inline-flex shrink-0 gap-0.5 rounded-full border border-border bg-secondary p-0.5",
          disabled && "opacity-70",
          className,
        )}
      >
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={option.value === value}
            title={option.hint}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-8 min-w-9 whitespace-nowrap rounded-full px-2.5 text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed sm:px-3",
              option.value === value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground enabled:hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={option.value === value}
          title={option.hint}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            "min-h-8 min-w-9 rounded-lg border px-2.5 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70",
            option.value === value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-secondary text-secondary-foreground hover:border-primary/60",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function GuitarTypeSwitch({
  value,
  onChange,
}: {
  value: GuitarType;
  onChange: (value: GuitarType) => void;
}) {
  return (
    <Segmented
      variant="switch"
      label="Gitarrentyp"
      value={value}
      onChange={onChange}
      options={GUITAR_TYPE_IDS.map((id) => ({
        value: id,
        label: GUITAR_TYPES[id].label,
        hint: GUITAR_TYPES[id].hint,
      }))}
    />
  );
}

export function favoriteKeyLabel(key: Key, naming: Naming): string {
  return `${formatNote(key.tonic, naming)}${key.mode === "minor" ? "m" : ""}`;
}

export function FavoriteKeyPicker({
  value,
  onChange,
  naming,
}: {
  value: string[];
  onChange: (keys: string[]) => void;
  naming: Naming;
}) {
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((entry) => entry !== id) : [...value, id]);
  return (
    <div className="space-y-3">
      {(["major", "minor"] as const).map((mode) => (
        <div key={mode}>
          <p className="mb-1.5 text-xs text-muted-foreground">
            {mode === "major" ? "Dur" : "Moll"}
          </p>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {allKeys(mode).map((key) => {
              const id = keyId(key);
              return (
                <Chip key={id} active={value.includes(id)} onClick={() => toggle(id)}>
                  {favoriteKeyLabel(key, naming)}
                </Chip>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function KeyPicker({
  value,
  onChange,
  naming,
  mode,
  label = "Tonart",
}: {
  value: Key;
  onChange: (key: Key) => void;
  naming: Naming;
  mode: Mode;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
      {allKeys(mode).map((key) => {
        const active = keyId(key) === keyId(value);
        return (
          <button
            key={keyId(key)}
            type="button"
            aria-pressed={active}
            aria-label={formatKey(key, naming)}
            onClick={() => onChange(key)}
            className={cn(
              "min-h-8 rounded-lg border text-sm font-semibold transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-secondary text-secondary-foreground hover:border-primary/60",
            )}
          >
            {formatNote(key.tonic, naming)}
            {mode === "minor" ? "m" : ""}
          </button>
        );
      })}
    </div>
  );
}

/** Shared frame for the settings row at the top of every practice section. */
export const SETTINGS_BAR = "rounded-lg border border-border bg-card/80 px-2 py-1.5";
export const SETTINGS_LABEL = "text-[11px] font-medium leading-4 text-foreground/80";

export function LevelRing({ level }: { level: number }) {
  return (
    <span
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold"
      style={{ borderColor: levelRingColor(Number.isFinite(level) ? level : 1) }}
      aria-label={`Level ${level}`}
    >
      {Number.isFinite(level) ? level : "?"}
    </span>
  );
}

export function CompactSelect<T extends string | number>({
  label,
  value,
  onChange,
  options,
  className,
  disabled = false,
  prominent = false,
  inline = false,
  toolbar = false,
  groupLabel,
  describedBy,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  className?: string;
  disabled?: boolean;
  /** Larger label and field for the main controls of a page. */
  prominent?: boolean;
  /** Label beside the field, for single-row toolbars. */
  inline?: boolean;
  /** Compact field for the settings bar. */
  toolbar?: boolean;
  /** Heading shown above the options inside the open list. */
  groupLabel?: string;
  describedBy?: string;
}) {
  const items = options.map((option) => (
    <option key={String(option.value)} value={String(option.value)}>
      {option.label}
    </option>
  ));
  return (
    <label
      className={cn(
        "flex flex-col gap-0.5 text-[11px] text-muted-foreground",
        prominent && "min-w-0 gap-1 text-sm font-medium text-foreground/85",
        inline && "flex-row items-center gap-2 text-xs",
        toolbar && cn("min-w-0 gap-1", SETTINGS_LABEL),
        className,
      )}
    >
      {inline ? <span>{label}</span> : label}
      <select
        aria-label={label}
        aria-describedby={describedBy}
        disabled={disabled}
        className={cn(
          "h-8 rounded-md border border-input bg-background px-2 text-sm font-semibold text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70",
          prominent && "h-9 w-full min-w-0 px-2.5 text-sm",
          inline && "h-8",
          toolbar && "h-8 w-full min-w-0 truncate px-1.5",
        )}
        value={String(value)}
        onChange={(event) => {
          const raw = event.target.value;
          const match = options.find((option) => String(option.value) === raw);
          if (match) onChange(match.value);
        }}
      >
        {groupLabel ? <optgroup label={groupLabel}>{items}</optgroup> : items}
      </select>
    </label>
  );
}

/** Every exercise shows its constraints, so the limits are always clear. */
export function ConstraintBar({
  keyLabel,
  guitarType,
  position,
  tempo,
  maxFret,
}: {
  keyLabel: string;
  guitarType: GuitarType;
  position: number | null;
  tempo?: number;
  maxFret: number;
}) {
  const items = [
    ["Tonart", keyLabel],
    ["Gitarre", GUITAR_TYPES[guitarType].label],
    ["Lage", position === null ? "ganzes Griffbrett" : positionLabel(position)],
    ...(tempo ? [["Tempo", `${tempo} BPM`]] : []),
    ["Höchster Bund", String(maxFret)],
  ];
  return (
    <dl
      data-testid="constraints"
      className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm"
    >
      {items.map(([name, value]) => (
        <div key={name} className="flex items-baseline gap-1.5">
          <dt className="text-xs text-muted-foreground">{name}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PageHeader({
  title,
  lead,
  titleAction,
  children,
}: {
  title: string;
  lead?: string;
  /** Control placed right beside the heading; wraps below it, left-aligned, when space runs out. */
  titleAction?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const heading = <h1 className="font-display text-2xl font-semibold sm:text-4xl">{title}</h1>;
  return (
    <header className="mb-3 flex flex-col gap-1.5 sm:mb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {titleAction ? (
          <div className="mb-2 flex flex-wrap items-center justify-start gap-x-3 gap-y-2 sm:gap-x-5">
            {heading}
            {titleAction}
          </div>
        ) : (
          heading
        )}
        {lead && (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground sm:mt-2 sm:text-base">
            {lead}
          </p>
        )}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </header>
  );
}

export function Panel({
  title,
  hint,
  children,
  className,
}: {
  title?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("rounded-xl border border-border bg-card/90 p-3 shadow-soft sm:p-4", className)}
    >
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className={title || hint ? "mt-3" : undefined}>{children}</div>
    </section>
  );
}

export function StateMessage({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/50 px-6 py-10 text-center">
      <p className="font-display text-xl font-semibold">{title}</p>
      {text && <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{text}</p>}
      {children && <div className="mt-5 flex justify-center">{children}</div>}
    </div>
  );
}
