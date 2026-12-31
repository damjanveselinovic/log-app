import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign In · Log" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-gutter pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-sm animate-enter">
        <div className="mb-10 flex flex-col items-center text-center">
          <div className="mb-5 flex size-20 items-center justify-center rounded-[1.375rem] bg-accent text-accent-contrast shadow-lg">
            <span className="text-[2.5rem] leading-none font-bold">L</span>
          </div>
          <h1 className="text-large-title font-bold">Log</h1>
          <p className="mt-1 text-subhead text-label-2">Sign in to continue</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
