import { describe, expect, it } from "vitest";
import {
  cloneSection,
  defaultPageDocument,
  fieldText,
  parsePageDocument,
  sectionCards,
  sectionListTexts,
} from "@/lib/page-content";

describe("page content", () => {
  it("ships structured defaults for start and theory and fields for other pages", () => {
    const start = defaultPageDocument("start");
    expect(start.layout).toBe("structured");
    expect(start.sections.length).toBeGreaterThan(3);
    expect(fieldText(start, "heroTitle")).toBe("Verstehe das Griffbrett.");
    expect(sectionListTexts(start, "problem").length).toBeGreaterThan(2);
    expect(sectionCards(start, "faq")[0]?.title).toMatch(/Für wen ist/);

    const theory = defaultPageDocument("theorie");
    expect(theory.layout).toBe("structured");
    expect(fieldText(theory, "title")).toBe("Theorie");
    expect(fieldText(theory, "areaGriffbrett")).toBe("Griffbrett");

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

  it("keeps stored database texts even when they match an older shipped version", () => {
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
    const parsed = parsePageDocument("theorie", stored);
    expect(fieldText(parsed, "lead")).toMatch(/Basics vorrausgesetzt/);
    expect(parsed.sections.find((section) => section.id === "toene")?.title).toBe(
      "Das Gitarrenbrett: Töne und Bünde",
    );
    expect(
      parsed.sections
        .find((section) => section.id === "intervalle")
        ?.blocks.find((block) => block.type === "paragraph"),
    ).toMatchObject({
      spans: [
        {
          text: "Ein Intervall misst den Abstand vom Grundton. Zahl und Halbtöne gehören zusammen.",
        },
      ],
    });
  });
});
