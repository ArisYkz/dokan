import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ImageLightbox from "@/components/ImageLightbox";

describe("ImageLightbox", () => {
  it("renders every product image with prev/next controls and zoom buttons", () => {
    render(
      <ImageLightbox
        open
        images={["https://img.example/1.jpg", "https://img.example/2.jpg", "https://img.example/3.jpg"]}
        startIndex={1}
        onClose={vi.fn()}
        title="Product Images"
      />,
    );

    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getByRole("button", { name: /previous image/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /next image/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /zoom in/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /zoom out/i })).toBeDisabled();
    expect(screen.getByText(/২ \/ ৩/)).toBeInTheDocument();
  });

  it("zooms the active image in and back out", () => {
    render(
      <ImageLightbox open images={["https://img.example/1.jpg"]} onClose={vi.fn()} title="Product Images" />,
    );

    const img = screen.getByRole("img");
    fireEvent.click(screen.getByRole("button", { name: /zoom in/i }));
    expect(img.style.transform).toContain("scale(2)");
    expect(screen.getByRole("button", { name: /reset zoom/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /zoom out/i }));
    expect(img.style.transform).toContain("scale(1)");
  });

  it("hides navigation controls for a single image", () => {
    render(
      <ImageLightbox open images={["https://img.example/1.jpg"]} onClose={vi.fn()} title="Product Images" />,
    );

    expect(screen.queryByRole("button", { name: /next image/i })).toBeNull();
  });
});
