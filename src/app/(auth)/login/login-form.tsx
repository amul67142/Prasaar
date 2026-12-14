"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction, oauthAction } from "../actions";
import { Field, FormError, FormNotice, linkClass, OAuthButtons, OrDivider, SubmitButton, type OAuthProviderId } from "../form-bits";

export function LoginForm({ next, notice, initialError, providers }: { next: string; notice?: string; initialError?: string; providers: OAuthProviderId[] }) {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <>
      <FormNotice message={notice} />
      <FormError message={state?.error ?? initialError} />
      {providers.length ? (
        <>
          <OAuthButtons providers={providers} next={next} action={oauthAction} />
          <OrDivider />
        </>
      ) : null}
      <form action={action} className="space-y-6">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="Enter your email" required />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          aside={
            <Link href="/forgot-password" className={`text-sm ${linkClass}`}>
              Forgot password?
            </Link>
          }
        />
        <SubmitButton>Log in</SubmitButton>
      </form>
    </>
  );
}
