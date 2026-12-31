import type { ReactNode } from "react";
import { BottomNav } from "@/components/nav/BottomNav";

/** Signed-in shell: page content plus the bottom tab bar. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <main>{children}</main>
      <BottomNav />
    </>
  );
}
