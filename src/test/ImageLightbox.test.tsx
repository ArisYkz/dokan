import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ImageLightbox from "@/components/ImageLightbox";

describe("ImageLightbox", () => {
  it("renders every product image with prev/next controls", () => {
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
    expect(screen.getByText(/2 \/ 3/)).toBeInTheDocument();
  });

  it("hides navigation controls for a single image", () => {
    render(
      <ImageLightbox open images={["https://img.example/1.jpg"]} onClose={vi.fn()} title="Product Images" />,
    );

    expect(screen.queryByRole("button", { name: /next image/i })).toBeNull();
  });
});
