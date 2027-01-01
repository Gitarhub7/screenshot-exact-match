import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { GuideDialog } from "@/components/music/GuideDialog";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    onClick,
  }: {
    children: ReactNode;
    to?: string;
    onClick?: () => void;
  }) => (
    <a href={typeof to === "string" ? to : "/"} onClick={onClick}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

describe("guide dialog", () => {
  it("shows the one-time practice guide with exercise and theory buttons", () => {
    const onContinue = vi.fn();
    render(<GuideDialog open onContinue={onContinue} />);
    expect(screen.getByRole("heading", { name: "So übst du auf Gitarhub" })).toBeInTheDocument();
    expect(screen.getByText("Drei Bereiche, Level 1 bis 10")).toBeInTheDocument();
    expect(screen.getByText(/Notenlesen brauchst du nicht/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zum Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Übungen" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Theorie" })).toHaveAttribute("href", "/theorie");
    fireEvent.click(screen.getByRole("button", { name: "Zum Dashboard" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
