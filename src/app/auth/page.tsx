import { Suspense } from "react";
import { AuthForm, AuthFormWithUrlError } from "@/components/auth-form";

export default function AuthPage() {
  // Reading `?error=` needs a Suspense boundary under Cache Components; the fallback is
  // the same form without the error, so the prerendered shell looks identical.
  return (
    <Suspense fallback={<AuthForm />}>
      <AuthFormWithUrlError />
    </Suspense>
  );
}
