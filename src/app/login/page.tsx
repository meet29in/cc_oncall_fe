import type { Metadata } from "next";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6 pb-24">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sign in to On-call</h1>
        <p className="mt-1 text-muted-foreground">Ask an admin if you do not have an account yet.</p>
      </div>
      <LoginForm />
    </main>
  );
}
