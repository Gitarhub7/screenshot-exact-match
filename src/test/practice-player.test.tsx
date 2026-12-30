import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PracticePlayer } from "@/components/music/PracticePlayer";
import { bundledTemplates, DEFAULT_KEY_ID, DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import { progressionTemplates } from "@/lib/templates";
import { parseKeyId } from "@/music/core/theory";
import { DEFAULT_POSITION, realizeProgression } from "@/music/guitar/realize";
import type { PlaybackOptions } from "@/music/audio/engine";

const startPlayback = vi.hoisted(() =>
  vi.fn(async (_options: PlaybackOptions) => ({ stop: vi.fn() })),
);
const unlockAudio = vi.hoisted(() => vi.fn());

vi.mock("@/music/audio/engine", async (original) => ({
  ...(await original<typeof import("@/music/audio/engine")>()),
  audioSupported: () => true,
  unlockAudio,
  startPlayback,
}));

afterEach(() => {
  cleanup();
  startPlayback.mockClear();
  unlockAudio.mockClear();
});

function renderPlayer() {
  const template =
    progressionTemplates(bundledTemplates()).find(
      (entry) => entry.template.id === DEFAULT_PROGRESSION_ID,
    ) ?? progressionTemplates(bundledTemplates())[0]!;
  const piece = realizeProgression(template.content, parseKeyId(DEFAULT_KEY_ID)!, {
    variant: "basis",
    meter: "4/4",
    barsPerChord: 1,
    maxFret: 15,
    position: DEFAULT_POSITION.basis.western,
  });
  render(
    <PracticePlayer
      piece={piece}
      settings={{
        bpm: 90,
        meter: "4/4",
        barsPerChord: 1,
        countInBars: 0,
        beat: false,
        chords: true,
      }}
      onSettings={() => {}}
    />,
  );
}

describe("backing loop keyboard", () => {
  it("pauses and restarts the loop with space without scrolling", async () => {
    renderPlayer();
    const space = new KeyboardEvent("keydown", {
      key: " ",
      code: "Space",
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    await waitFor(() => expect(startPlayback).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Stopp" })).toBeInTheDocument();

    const pause = new KeyboardEvent("keydown", {
      key: " ",
      code: "Space",
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(pause);
    expect(pause.defaultPrevented).toBe(true);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Loop starten" })).toBeInTheDocument(),
    );

    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true }),
    );
    await waitFor(() => expect(startPlayback).toHaveBeenCalledTimes(2));
  });

  it("leaves space alone while typing in a field", () => {
    renderPlayer();
    const field = document.createElement("input");
    document.body.append(field);
    field.focus();
    const space = new KeyboardEvent("keydown", {
      key: " ",
      code: "Space",
      bubbles: true,
      cancelable: true,
    });
    field.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(false);
    expect(startPlayback).not.toHaveBeenCalled();
    field.remove();
  });
});
