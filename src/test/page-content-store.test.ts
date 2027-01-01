import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultPageDocument } from "@/lib/page-content";
import { cachedPageDocument, loadPageDocument, writeLocalPage } from "@/lib/page-content-store";

const maybeSingle = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle,
        }),
      }),
    }),
  },
}));

afterEach(() => {
  localStorage.clear();
  maybeSingle.mockReset();
});

describe("page content store", () => {
  it("loads theory texts from the database and stores them as cache", async () => {
    const stored = defaultPageDocument("theorie");
    stored.fields["lead"] = [{ text: "Admin-Lead aus der Datenbank" }];
    maybeSingle.mockResolvedValue({ data: { document: stored }, error: null });

    const loaded = await loadPageDocument("theorie");
    expect(loaded.fields["lead"]?.[0]?.text).toBe("Admin-Lead aus der Datenbank");
    expect(cachedPageDocument("theorie").fields["lead"]?.[0]?.text).toBe(
      "Admin-Lead aus der Datenbank",
    );
  });

  it("falls back to the cache when the database is unavailable", async () => {
    const cached = defaultPageDocument("theorie");
    cached.fields["lead"] = [{ text: "Gespeicherter Cache-Lead" }];
    writeLocalPage(cached);
    maybeSingle.mockResolvedValue({ data: null, error: { message: "offline" } });

    const loaded = await loadPageDocument("theorie");
    expect(loaded.fields["lead"]?.[0]?.text).toBe("Gespeicherter Cache-Lead");
  });

  it("uses shipped defaults when neither database nor cache has texts", async () => {
    maybeSingle.mockRejectedValue(new Error("network"));
    const loaded = await loadPageDocument("theorie");
    expect(loaded.fields["lead"]?.[0]?.text).toMatch(/ohne Notenlesen/);
    expect(loaded.sections.find((section) => section.id === "warp")?.title).toBe(
      "Der G–B-Übergang",
    );
  });
});
