import { createServerFn } from "@tanstack/react-start";

export const getAiScanStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { aiScanStatus } = await import("./ai.server");
  return aiScanStatus();
});

export const scanWithAi = createServerFn({ method: "POST" })
  .validator((data: { accessToken: string; imageDataUrl?: string; text?: string }) => {
    if (!data || typeof data.accessToken !== "string" || data.accessToken.length < 8) {
      throw new Error("Für die KI-Erkennung ist eine Anmeldung nötig.");
    }
    const next: { accessToken: string; imageDataUrl?: string; text?: string } = {
      accessToken: data.accessToken,
    };
    if (typeof data.imageDataUrl === "string") next.imageDataUrl = data.imageDataUrl;
    if (typeof data.text === "string") next.text = data.text;
    return next;
  })
  .handler(async ({ data }) => {
    const { runAiScan } = await import("./ai.server");
    return runAiScan(data);
  });
