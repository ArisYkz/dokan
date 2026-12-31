import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@/lib/i18n";
import { TooltipProvider } from "@/components/ui/tooltip";
import OrderCard from "@/components/dashboard/OrderCard";
import type { OrderRow } from "@/types/store";

const makeOrder = (overrides: Partial<OrderRow> = {}): OrderRow => ({
  id: "o1", store_id: "s1", public_order_id: "Q-1001",
  customer_name: "Ayesha", customer_phone: "01320836093", customer_address: "Dhaka",
  total_price: 500, subtotal: 500, tax_amount: 0, status: "new",
  created_at: "2026-12-31T10:00:00Z", updated_at: "2026-12-31T10:00:00Z",
  reference_code: null, promo_code: null, discount_amount: 0, payment_method: "cod",
  order_items: [{ product_id: "p1", product_name: "Saree", quantity: 1, product_price: 500 }],
  ...overrides,
});

const renderCard = (order: OrderRow, onDownloadInvoice = vi.fn()) => {
  render(
    <TooltipProvider>
      <OrderCard order={order} variant="active" onDownloadInvoice={onDownloadInvoice} />
    </TooltipProvider>,
  );
  return onDownloadInvoice;
};

describe("OrderCard invoice availability", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(["new", "awaiting_verification", "payment_rejected", "cancelled", "returned", "refunded"])(
    "shows the Invoice button for %s orders",
    (status) => {
      renderCard(makeOrder({ status }));
      expect(screen.getByRole("button", { name: /invoice|ইনভয়েস/i })).toBeInTheDocument();
    },
  );

  it("passes the order to the invoice handler when clicked", () => {
    const order = makeOrder({ status: "cancelled" });
    const onDownload = renderCard(order);
    fireEvent.click(screen.getByRole("button", { name: /invoice|ইনভয়েস/i }));
    expect(onDownload).toHaveBeenCalledWith(order);
  });
});
