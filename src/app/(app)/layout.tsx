import { Suspense, type ReactNode } from "react";
import { BottomNav, BottomNavBar } from "@/components/nav/BottomNav";
import { RefreshOnReturn } from "@/components/nav/RefreshOnReturn";

/** Signed-in shell: page content plus the bottom tab bar. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <main>{children}</main>
      <RefreshOnReturn />
      {/* The active tab depends on the URL, which dynamic routes only know at request time. */}
      <Suspense fallback={<BottomNavBar />}>
        <BottomNav />
      </Suspense>
    </>
  );
}
