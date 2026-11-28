import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { CustomerDashboardClient } from "@/components/dashboard/CustomerDashboardClient";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import {
  getCurrentUser,
  listEmailLogsForActor,
  listOrdersForCustomer,
  listProducts,
  listProofsForCustomer,
  listSavedDesignsForUser,
} from "@/lib/data/repository";

async function DashboardBody() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const [orders, savedDesigns, proofs, products, emailLogs] = await Promise.all([
    listOrdersForCustomer(user.id),
    listSavedDesignsForUser(user.id),
    listProofsForCustomer(user.id),
    listProducts(true),
    listEmailLogsForActor(user),
  ]);

  return (
    <CustomerDashboardClient
      user={user}
      orders={orders}
      savedDesigns={savedDesigns}
      proofs={proofs}
      products={products}
      emailLogs={emailLogs}
    />
  );
}

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-xs text-slate-text">
              Loading customer dashboard...
            </div>
          }
        >
          <DashboardBody />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
