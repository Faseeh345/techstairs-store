import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { OrderConfirmation } from "./order-confirmation";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
};

export default function CheckoutSuccessPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <Suspense
        fallback={
          <p className="flex items-center justify-center gap-2 text-slate-500">
            <Loader2 className="size-5 animate-spin" aria-hidden /> Confirming your order…
          </p>
        }
      >
        <OrderConfirmation />
      </Suspense>
    </div>
  );
}
