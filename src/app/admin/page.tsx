import React, { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import {
  getAdminAnalytics,
  getCurrentUser,
  listAllOrdersForAdmin,
  listAllUsersForAdmin,
  listDivisions,
  listEmailLogsForActor,
  listProducts,
} from "@/lib/data/repository";

async function AdminBody() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (user.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-copper">
          403 · Role Restricted
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold text-ink">
          Administrator Console Only
        </h1>
        <p className="mt-2 text-sm text-slate-text">
          Customer accounts are strictly isolated from internal production files
          and other customers’ orders.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-block rounded-sm bg-ink px-4 py-2.5 text-xs font-bold text-paper"
        >
          Return to Customer Dashboard
        </Link>
      </div>
    );
  }

  const [orders, divisions, products, users, analytics, emailLogs] =
    await Promise.all([
      listAllOrdersForAdmin(),
      listDivisions(true),
      listProducts(true),
      listAllUsersForAdmin(),
      getAdminAnalytics(),
      listEmailLogsForActor(user),
    ]);

  return (
    <AdminConsoleClient
      initialOrders={orders}
      divisions={divisions}
      products={products}
      users={users}
      analytics={analytics}
      emailLogs={emailLogs}
    />
  );
}

export default function AdminPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-xs text-slate-text">
              Loading production console...
            </div>
          }
        >
          <AdminBody />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
