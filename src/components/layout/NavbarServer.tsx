import React, { Suspense } from "react";
import { getCurrentUser } from "@/lib/data/repository";
import { Navbar } from "./Navbar";

async function NavbarWithUser() {
  const user = await getCurrentUser();
  return <Navbar user={user} />;
}

export function NavbarServer() {
  return (
    <Suspense fallback={<Navbar user={null} />}>
      <NavbarWithUser />
    </Suspense>
  );
}
