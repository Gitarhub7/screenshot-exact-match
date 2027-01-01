import { describe, expect, it } from "vitest";
import {
  cloneSection,
  defaultPageDocument,
  fieldText,
  parsePageDocument,
  reconcileTheoryDocument,
} from "@/lib/page-content";

describe("page content", () => {
  it("ships structured defaults for start and theory and fields for other pages", () => {
    const start = defaultPageDocument("start");
    expect(start.layout).toBe("structured");
    expect(start.sections.length).toBeGreaterThan(3);
    expect(fieldText(start, "heroTitle")).toBe("Verstehe das Griffbrett.");

    const theory = defaultPageDocument("theorie");
    expect(theory.layout).toBe("structured");
    expect(fieldText(theory, "title")).toBe("Theorie");

    const profile = defaultPageDocument("profil");
    expect(profile.layout).toBe("fields");
    expect(fieldText(profile, "title")).toBe("Profil");
  });

  it("copies a section with new ids and falls back when stored data is broken", () => {
    const start = defaultPageDocument("start");
    const copy = cloneSection(start.sections[0]!);
    expect(copy.id).not.toBe(start.sections[0]!.id);
    expect(parsePageDocument("start", null).sections).toHaveLength(start.sections.length);
  });

  it("replaces leftover theory defaults and keeps custom admin texts", () => {
    const stored = defaultPageDocument("theorie");
    stored.fields["lead"] = [
      {
        text: "Basics vorrausgesetzt. Hier lernst du, wie du Töne, Akkorde und Skalen auf dem Griffbrett findest.",
      },
    ];
    const custom = stored.sections.find((section) => section.id === "toene");
    const shipped = stored.sections.find((section) => section.id === "intervalle");
    if (!custom || !shipped) throw new Error("Kapitel fehlen");
    custom.title = "Das Gitarrenbrett: Töne und Bünde";
    custom.blocks = [
      {
        id: "h-toene",
        type: "heading",
        level: 2,
        spans: [{ text: "Das Gitarrenbrett: Töne und Bünde" }],
      },
      {
        id: "p-toene",
        type: "paragraph",
        spans: [
          {
            text: "Ein Bund ist ein Halbton. Verwende offene Saite, 5. Bund und 12. Bund als erste Orientierungs Anker.",
          },
        ],
      },
    ];
    shipped.title = "Intervalle";
    shipped.blocks = [
      { id: "h-int", type: "heading", level: 2, spans: [{ text: "Intervalle" }] },
      {
        id: "p-int",
        type: "paragraph",
        spans: [
          {
            text: "Ein Intervall misst den Abstand vom Grundton. Zahl und Halbtöne gehören zusammen.",
          },
        ],
      },
    ];
    const reconciled = reconcileTheoryDocument(stored);
    expect(fieldText(reconciled, "lead")).toMatch(/Basics vorrausgesetzt/);
    expect(reconciled.sections.find((section) => section.id === "toene")?.title).toBe(
      "Das Gitarrenbrett: Töne und Bünde",
    );
    expect(
      reconciled.sections
        .find((section) => section.id === "intervalle")
        ?.blocks.find((block) => block.type === "paragraph"),
    ).toMatchObject({
      spans: [
        {
          text: "Ein Intervall ist der Abstand vom Grundton. Die Zahl zählt die Stufen, die Halbtöne den Bundweg.",
        },
      ],
    });
    expect(reconciled.sections.map((section) => section.id)).toEqual(
      defaultPageDocument("theorie").sections.map((section) => section.id),
    );
  });
});
