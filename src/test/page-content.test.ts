import { describe, expect, it } from "vitest";
import {
  cloneSection,
  defaultPageDocument,
  fieldText,
  parsePageDocument,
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
});
