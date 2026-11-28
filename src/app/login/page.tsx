import React, { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { Footer } from "@/components/layout/Footer";
import { NavbarServer } from "@/components/layout/NavbarServer";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <NavbarServer />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-4xl px-4 py-12 font-mono text-xs text-slate-text">
              Loading sign-in portal...
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
