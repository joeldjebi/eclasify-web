// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setTestLocale } from "@/test/intl";
import { ContentLangBadge, differsFromUi } from "./ContentLangBadge";

afterEach(cleanup);

describe("ContentLangBadge", () => {
  it("interface française : badge EN pour un message anglais, rien pour un message français ou sans langue", () => {
    const { container, rerender } = render(<ContentLangBadge language="en" />);
    expect(screen.getByText("EN")).toBeTruthy();
    expect(screen.getByText("En anglais")).toBeTruthy();
    rerender(<ContentLangBadge language="fr" />);
    expect(container.textContent).toBe("");
    rerender(<ContentLangBadge language={null} />);
    expect(container.textContent).toBe("");
  });
  it("interface anglaise : badge FR pour un message français", () => {
    setTestLocale("en");
    const { container } = render(<ContentLangBadge language="fr" />);
    expect(screen.getByText("FR")).toBeTruthy();
    expect(screen.getByText("In French")).toBeTruthy();
    expect(container.querySelector("[lang=fr]")).toBeTruthy();
  });
  it("differsFromUi", () => {
    expect(differsFromUi("en", "fr")).toBe(true);
    expect(differsFromUi("en", "en")).toBe(false);
    expect(differsFromUi(undefined, "en")).toBe(false);
  });
});
