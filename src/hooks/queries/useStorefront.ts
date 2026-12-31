import { useQuery } from "@tanstack/react-query";
import { fetchStoreBySlug } from "@/services/storeService";
import { fetchStoreProductsWithMeta } from "@/services/productService";
import { supabase } from "@/integrations/supabase/client";
import type { StoreRow } from "@/types/store";
import type { VariantRow } from "@/services/variantService";

export const useStorefrontStore = (slug: string | undefined) =>
  useQuery({
    queryKey: ["storefront-store", slug],
    queryFn: async () => {
      const data = await fetchStoreBySlug(slug!);
      return data as unknown as StoreRow | null;
    },
    enabled: !!slug,
    staleTime: 60_000,
  });

export const useStorefrontProducts = (storeId: string | undefined) =>
  useQuery({
    queryKey: ["storefront-products", storeId],
    queryFn: async () => {
      const { products, images, variants } = await fetchStoreProductsWithMeta(storeId!);
      return { products, images, variants: variants as Record<string, VariantRow[]> };
    },
    enabled: !!storeId,
    staleTime: 30_000,
  });

export const useStorefrontCategories = (storeId: string | undefined) =>
  useQuery({
    queryKey: ["storefront-categories", storeId],
    queryFn: async () => {
      const { fetchCategories } = await import("@/services/categoryService");
      return fetchCategories(storeId!);
    },
    enabled: !!storeId,
    staleTime: 60_000,
  });

export const useProductReviews = (productId: string | undefined) =>
  useQuery({
    queryKey: ["product-reviews", productId],
    queryFn: async () => {
      const { data } = await supabase
        .from("reviews")
        .select("rating")
        .eq("product_id", productId!);
      if (!data || data.length === 0) return { avgRating: 0, reviewCount: 0 };
      const avg = data.reduce((s: number, r: { rating: number }) => s + r.rating, 0) / data.length;
      return { avgRating: avg, reviewCount: data.length };
    },
    enabled: !!productId,
    staleTime: 60_000,
  });
