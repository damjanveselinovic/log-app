"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { login, type LoginState } from "@/lib/auth/actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, action, pending] = useActionState(login, initialState);

  return (
    <form action={action} className="space-y-3">
      <TextField
        type="password"
        name="password"
        autoComplete="current-password"
        placeholder="Password"
        aria-label="Password"
        aria-invalid={!!state.error}
        required
        autoFocus
      />
      <p role="alert" className="min-h-5 px-1 text-footnote text-danger">
        {state.error}
      </p>
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Signing In…" : "Sign In"}
      </Button>
    </form>
  );
}
