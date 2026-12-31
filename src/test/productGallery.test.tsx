import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import ProductGallery from "@/components/ProductGallery";

describe("ProductGallery", () => {
  it("renders without crashing (regression: missing useCallback import)", () => {
    expect(() =>
      render(<ProductGallery images={["https://img.example/1.jpg", "https://img.example/2.jpg"]} productName="Test product" />),
    ).not.toThrow();
  });

  it("opens the zoomable lightbox when an image is clicked", () => {
    render(<ProductGallery images={["https://img.example/1.jpg", "https://img.example/2.jpg"]} productName="Test product" />);

    fireEvent.click(screen.getByRole("button", { name: /test product 1.*view larger/i }));
    expect(screen.getByRole("button", { name: /zoom in/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /next image/i })).toBeInTheDocument();
  });

  it("opens the lightbox for a single-image product too", () => {
    render(<ProductGallery images={["https://img.example/1.jpg"]} productName="Solo product" />);

    fireEvent.click(screen.getByRole("button", { name: /solo product.*view larger/i }));
    expect(screen.getByRole("button", { name: /zoom in/i })).toBeInTheDocument();
  });
});