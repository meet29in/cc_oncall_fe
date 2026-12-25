"use client";

import { useMutation } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, request } from "@/lib/api";

export function LoginForm() {
  const signIn = useMutation({
    mutationFn: (form: FormData) => request("POST", "/auth/login", { email: form.get("email"), password: form.get("password") }),
    onSuccess: () => {
      // A full page load, so that nothing the last person saw stays in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    },
  });
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        signIn.mutate(new FormData(event.currentTarget));
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required autoFocus className="h-10" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required className="h-10" />
      </div>
      {signIn.error && (
        <p role="alert" className="text-sm text-alarm">
          {signIn.error instanceof ApiError ? signIn.error.message : "Something went wrong. Try again."}
        </p>
      )}
      <Button type="submit" size="lg" className="h-10" disabled={signIn.isPending}>
        {signIn.isPending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
