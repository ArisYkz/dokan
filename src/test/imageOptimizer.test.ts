import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("browser-image-compression", () => ({
  default: vi.fn(async () => new Blob(["compressed"], { type: "image/webp" })),
}));

import imageCompression from "browser-image-compression";
import { optimizeImage } from "@/lib/imageOptimizer";

describe("optimizeImage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("targets sharp product images (1600px, ~90% quality, 350KB cap)", async () => {
    const input = new Blob([new Uint8Array(2048)], { type: "image/png" });
    const result = await optimizeImage(input, "My Product");

    expect(imageCompression).toHaveBeenCalledWith(
      expect.any(File),
      expect.objectContaining({
        maxSizeMB: 0.35,
        maxWidthOrHeight: 1600,
        initialQuality: 0.9,
        fileType: "image/webp",
      }),
    );
    expect(result.fileName).toMatch(/^my-product-\d+\.webp$/);
    expect(result.originalSize).toBe(2048);
  });
});
