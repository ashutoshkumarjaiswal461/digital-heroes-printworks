import React, { Suspense } from "react";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import { getCurrentUser, listProducts } from "@/lib/data/repository";
import { isStripeConfigured } from "@/lib/integrations/stripe";

async function CheckoutBody() {
  const [products, user] = await Promise.all([
    listProducts(false),
    getCurrentUser(),
  ]);
  return (
    <CheckoutClient
      products={products}
      currentUser={user}
      stripeConfigured={isStripeConfigured()}
    />
  );
}

export default function CheckoutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-5xl px-4 py-16 font-mono text-xs text-slate-text">
              Preparing checkout...
            </div>
          }
        >
          <CheckoutBody />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
