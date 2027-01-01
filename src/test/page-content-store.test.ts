import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultPageDocument } from "@/lib/page-content";
import {
  emergencyPageDocument,
  loadPageDocument,
  savePageDocument,
} from "@/lib/page-content-store";

const maybeSingle = vi.hoisted(() => vi.fn());
const upsert = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle,
        }),
      }),
      upsert,
    }),
  },
}));

afterEach(() => {
  localStorage.clear();
  maybeSingle.mockReset();
  upsert.mockReset();
});

describe("page content store", () => {
  it("loads theory texts from the database and stores them as emergency cache", async () => {
    const stored = defaultPageDocument("theorie");
    stored.fields["lead"] = [{ text: "Admin-Lead aus der Datenbank" }];
    maybeSingle.mockResolvedValue({ data: { document: stored }, error: null });

    const loaded = await loadPageDocument("theorie");
    expect(loaded.fields["lead"]?.[0]?.text).toBe("Admin-Lead aus der Datenbank");
    expect(emergencyPageDocument("theorie").fields["lead"]?.[0]?.text).toBe(
      "Admin-Lead aus der Datenbank",
    );
  });

  it("prefers the database over a stale emergency cache", async () => {
    const cached = defaultPageDocument("theorie");
    cached.fields["lead"] = [{ text: "Alter Cache-Lead" }];
    localStorage.setItem("gitarhub.pageContent", JSON.stringify({ theorie: cached }));
    const stored = defaultPageDocument("theorie");
    stored.fields["lead"] = [{ text: "Neuer Datenbank-Lead" }];
    maybeSingle.mockResolvedValue({ data: { document: stored }, error: null });

    const loaded = await loadPageDocument("theorie");
    expect(loaded.fields["lead"]?.[0]?.text).toBe("Neuer Datenbank-Lead");
  });

  it("falls back to the cache when the database is unavailable", async () => {
    const cached = defaultPageDocument("theorie");
    cached.fields["lead"] = [{ text: "Gespeicherter Cache-Lead" }];
    localStorage.setItem("gitarhub.pageContent", JSON.stringify({ theorie: cached }));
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

  it("writes admin texts to the database before updating the emergency cache", async () => {
    const doc = defaultPageDocument("dashboard");
    doc.fields["lead"] = [{ text: "Admin speichert direkt" }];
    upsert.mockResolvedValue({ error: null });

    await savePageDocument(doc);
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ page: "dashboard" }), {
      onConflict: "page",
    });
    expect(emergencyPageDocument("dashboard").fields["lead"]?.[0]?.text).toBe(
      "Admin speichert direkt",
    );
  });

  it("does not treat a failed database save as stored", async () => {
    const doc = defaultPageDocument("dashboard");
    doc.fields["lead"] = [{ text: "Nicht gespeichert" }];
    upsert.mockResolvedValue({ error: { message: "denied" } });

    await expect(savePageDocument(doc)).rejects.toEqual({ message: "denied" });
    expect(emergencyPageDocument("dashboard").fields["lead"]?.[0]?.text).not.toBe(
      "Nicht gespeichert",
    );
  });
});
