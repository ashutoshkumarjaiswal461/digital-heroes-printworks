import React, { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerOrderDetail } from "@/components/dashboard/CustomerOrderDetail";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import {
  getCurrentUser,
  getOrderDetailForActor,
} from "@/lib/data/repository";

async function CustomerOrderDetailBody({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  const { id } = await params;
  const detail = await getOrderDetailForActor(id, user);
  if (!detail || !detail.product) notFound();

  return (
    <CustomerOrderDetail
      order={detail.order}
      product={detail.product}
      proofs={detail.proofs}
      proofLogs={detail.proofLogs}
      statusLogs={detail.statusLogs}
    />
  );
}

export default function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-xs text-slate-text">
              Loading proof &amp; order timeline...
            </div>
          }
        >
          <CustomerOrderDetailBody params={params} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
