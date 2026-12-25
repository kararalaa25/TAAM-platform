import { Suspense } from "react";
import { LoginForm } from "@/components/marketplace/LoginForm";

export default function LoginPage() {
  return (
    <div className="px-4 py-16 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-md animate-pulse rounded-3xl bg-white/5" />
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
