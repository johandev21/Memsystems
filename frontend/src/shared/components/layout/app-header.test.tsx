import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "./app-header";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: { children: ReactNode; to?: string; [key: string]: unknown }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/features/account/components/user-avatar-menu", () => ({
  UserAvatarMenu: () => <div data-testid="user-avatar-menu">UserAvatarMenu</div>,
}));

describe("AppHeader", () => {
  afterEach(cleanup);

  it("aligns header content with the max-w-360 home layout and shared header height", () => {
    const { container } = render(<AppHeader />);
    const header = container.querySelector("header");
    const inner = header?.firstElementChild;

    expect(header).not.toBeNull();
    expect(header?.className).toContain("h-11");
    expect(header?.className).toContain("sm:h-12");
    expect(header?.className).toContain("w-full");
    expect(header?.className).toContain("pt-safe-header");

    expect(inner?.className).toContain("max-w-360");
    expect(inner?.className).toContain("px-3");
    expect(inner?.className).toContain("sm:px-6");
    expect(inner?.className).toContain("lg:px-8");

    expect(screen.getByRole("link", { name: "Memsystems" })).toBeDefined();
    expect(screen.getByTestId("user-avatar-menu")).toBeDefined();
  });
});
