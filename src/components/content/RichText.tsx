import type { ContentBlock, FontId, PageDocument, RichSpan, SizeId } from "@/lib/page-content";
import { cn } from "@/lib/utils";

const FONT: Record<FontId, string> = {
  sans: "font-sans",
  display: "font-display",
  mono: "font-mono",
};

const SIZE: Record<SizeId, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-lg",
  xl: "text-xl",
};

export function RichSpans({ spans }: { spans: readonly RichSpan[] }) {
  return (
    <>
      {spans.map((span, index) => (
        <span
          key={`${span.text}-${index}`}
          className={cn(
            span.bold && "font-semibold",
            span.underline && "underline",
            span.font && FONT[span.font],
            span.size && SIZE[span.size],
          )}
        >
          {span.text}
        </span>
      ))}
    </>
  );
}

export function RichBlocks({
  blocks,
  renderWidget,
}: {
  blocks: readonly ContentBlock[];
  renderWidget?: (block: ContentBlock) => React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      {blocks.map((block) => {
        if (block.type === "heading") {
          const Tag = block.level === 1 ? "h1" : block.level === 3 ? "h3" : "h2";
          return (
            <Tag
              key={block.id}
              className={
                block.level === 1
                  ? "font-display text-3xl font-semibold"
                  : block.level === 3
                    ? "text-lg font-semibold"
                    : "font-display text-2xl font-semibold"
              }
            >
              <RichSpans spans={block.spans} />
            </Tag>
          );
        }
        if (block.type === "paragraph") {
          return (
            <p key={block.id} className="leading-relaxed text-muted-foreground">
              <RichSpans spans={block.spans} />
            </p>
          );
        }
        if (block.type === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={block.id}
              className={block.ordered ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}
            >
              {block.items.map((item, index) => (
                <li key={index}>
                  <RichSpans spans={item} />
                </li>
              ))}
            </Tag>
          );
        }
        if (block.type === "callout") {
          return (
            <aside
              key={block.id}
              className="rounded-xl border border-primary/40 bg-accent/40 px-4 py-3"
            >
              {block.title && <p className="font-semibold text-primary">{block.title}</p>}
              <p className="mt-1 leading-relaxed">
                <RichSpans spans={block.spans} />
              </p>
            </aside>
          );
        }
        if (block.type === "music" || block.type === "emoji") {
          return (
            <p key={block.id} className="text-2xl" aria-hidden={block.type === "emoji"}>
              {block.type === "music" ? block.symbol : block.value}
            </p>
          );
        }
        return <div key={block.id}>{renderWidget?.(block)}</div>;
      })}
    </div>
  );
}

export function PageSections({
  document,
  renderWidget,
}: {
  document: PageDocument;
  renderWidget?: (block: ContentBlock) => React.ReactNode;
}) {
  return (
    <div className="space-y-10">
      {document.sections.map((section) => (
        <section key={section.id} aria-label={section.title}>
          <RichBlocks
            blocks={section.blocks}
            {...(renderWidget ? { renderWidget } : {})}
          />
        </section>
      ))}
    </div>
  );
}
