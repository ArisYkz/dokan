import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import "@/lib/i18n";
import ProductCard from "@/components/ProductCard";

const product = { id: "p1", name: "Jamdani Saree", price: 1200, stock: 10 };

describe("ProductCard", () => {
  it("does not show the stock quantity before opening the product", () => {
    render(<ProductCard product={product} index={0} onSelect={vi.fn()} onQuickAdd={vi.fn()} />);
    expect(screen.queryByText(/×\s*10/)).toBeNull();
    expect(screen.getByText(/১,২০০ ৳/)).toBeInTheDocument();
  });

  it("still shows Sold out for out-of-stock products", () => {
    render(<ProductCard product={{ ...product, stock: 0 }} index={0} onSelect={vi.fn()} />);
    expect(screen.getByText("Sold out")).toBeInTheDocument();
  });
});
