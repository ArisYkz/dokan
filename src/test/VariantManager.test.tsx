import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@/lib/i18n";
import VariantManager, { type VariantItem } from "@/components/VariantManager";

describe("VariantManager remembered colors", () => {
  it("offers previously used custom colors as one-tap chips", () => {
    const onChange = vi.fn();
    const variants: VariantItem[] = [{ variant_type: "Color", variant_value: "Black", price_adjustment: 0 }];
    render(
      <VariantManager
        variants={variants}
        onChange={onChange}
        rememberedColors={["Olive Green"]}
        onRememberColor={vi.fn()}
      />,
    );

    const chip = screen.getByRole("button", { name: "Olive Green" });
    fireEvent.click(chip);
    expect(onChange).toHaveBeenCalledWith([
      ...variants,
      { variant_type: "Color", variant_value: "Olive Green", price_adjustment: 0 },
    ]);
  });
});
