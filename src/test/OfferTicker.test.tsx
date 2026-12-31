import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import OfferTicker from "@/components/OfferTicker";

describe("OfferTicker", () => {
  it("renders nothing when there is no offer text", () => {
    const { container } = render(<OfferTicker text={null} />);
    expect(container.firstChild).toBeNull();
    expect(render(<OfferTicker text={"  \n  "} />).container.firstChild).toBeNull();
  });

  it("renders each offer line in a duplicated marquee track", () => {
    const { container } = render(<OfferTicker text={"Eid Sale\nFree delivery|2nd item"} />);
    expect(screen.getAllByText("Eid Sale")).toHaveLength(2);
    expect(screen.getAllByText("Free delivery")).toHaveLength(2);
    expect(screen.getAllByText("2nd item")).toHaveLength(2);
    expect(container.querySelector(".offer-marquee")).not.toBeNull();
    // Both marquee halves span at least the viewport so short headlines cross the whole banner
    const halves = container.querySelectorAll(".offer-marquee > div");
    expect(halves).toHaveLength(2);
    halves.forEach((half) => expect(half.className).toContain("min-w-[100vw]"));
  });
});
