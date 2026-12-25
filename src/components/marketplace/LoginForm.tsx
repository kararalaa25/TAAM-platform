"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          theme?: "dark" | "light" | "auto";
          callback: (token: string) => void;
          "expired-callback"?: () => void;
        }
      ) => string;
      reset: (id?: string) => void;
    };
  }
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.3l3.2 2.4C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 8.3 2.5 5.1 4.5 3.6 7.3z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.6 0 4.8-.9 6.4-2.3l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.2 4.9 5.4 8.8 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.4-1.1 2.5-2.1 3.2l3 2.5c1.7-1.6 2.8-4 2.8-8z"
      />
    </svg>
  );
}

export function LoginForm() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/services";
  const callbackError = searchParams.get("error");

  const [turnstileToken, setTurnstileToken] = useState("");
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "info";
    text: string;
  } | null>(
    callbackError
      ? {
          type: "error",
          text: "تعذّر إتمام تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.",
        }
      : null
  );

  const widgetRef = useRef<HTMLDivElement | null>(null);
  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "1x00000000000000000000AA";
  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (!configured) return;
    createClient()
      .auth.getUser()
      .then(({ data: { user } }) => {
        if (user) setSignedInEmail(user.email ?? "حسابك");
      });
  }, [configured]);

  useEffect(() => {
    const scriptId = "cf-turnstile-script";
    const renderWidget = () => {
      if (
        window.turnstile &&
        widgetRef.current &&
        widgetRef.current.childElementCount === 0
      ) {
        window.turnstile.render(widgetRef.current, {
          sitekey: siteKey,
          theme: "dark",
          callback: (token: string) => setTurnstileToken(token),
          "expired-callback": () => setTurnstileToken(""),
        });
      }
    };

    if (!document.getElementById(scriptId)) {
      const s = document.createElement("script");
      s.id = scriptId;
      s.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.defer = true;
      s.onload = renderWidget;
      document.head.appendChild(s);
    } else {
      renderWidget();
    }
  }, [siteKey]);

  const handleGoogleLogin = async () => {
    setMessage(null);
    setLoading(true);

    try {
      const verifyRes = await fetch("/api/auth/verify-turnstile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: turnstileToken }),
      });

      if (!verifyRes.ok) {
        setMessage({
          type: "error",
          text: "يرجى إتمام التحقق الأمني (Turnstile) والمحاولة مرة أخرى.",
        });
        return;
      }

      if (!configured) {
        setMessage({
          type: "info",
          text: "وضع المعاينة المحلية: أضف بيانات Supabase في .env.local لتفعيل الدخول عبر Google.",
        });
        return;
      }

      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/services";
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });

      if (error) {
        setMessage({ type: "error", text: error.message });
      }
    } finally {
      setLoading(false);
    }
  };

  if (signedInEmail) {
    return (
      <div className="mx-auto w-full max-w-md rounded-[1.75rem] border border-white/10 bg-white/[0.02] p-1.5">
        <div className="rounded-[1.4rem] border border-white/[0.07] bg-[#171717] p-6 text-center sm:p-8">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-white">أنت مسجّل الدخول</h1>
          <p className="mt-1.5 text-sm text-[#a1a1a1]">{signedInEmail}</p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/dashboard"
              className="brand-pill flex h-11 items-center justify-center rounded-full text-sm font-bold"
            >
              فتح لوحة البائع
            </Link>
            <Link
              href="/services"
              className="flex h-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm font-semibold text-white hover:bg-white/10"
            >
              تصفّح الخدمات
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-[1.75rem] border border-white/10 bg-white/[0.02] p-1.5">
      <div className="rounded-[1.4rem] border border-white/[0.07] bg-[#171717] p-6 sm:p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ec6b2f]/15 text-[#ec6b2f] ring-1 ring-[#ec6b2f]/25">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-white">
            تسجيل الدخول أو إنشاء حساب
          </h1>
          <p className="mt-1.5 text-sm text-[#a1a1a1]">
            ابدأ في ثوانٍ باستخدام حسابك على Google.
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex justify-center py-1">
            <div ref={widgetRef} />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-full bg-white px-5 text-sm font-bold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60"
          >
            <GoogleMark />
            {loading ? "جارٍ التحويل إلى Google..." : "المتابعة باستخدام Google"}
          </button>

          {message && (
            <div
              role="alert"
              className={`rounded-2xl border p-3.5 text-sm ${
                message.type === "error"
                  ? "border-red-500/30 bg-red-500/10 text-red-300"
                  : "border-[#ec6b2f]/30 bg-[#ec6b2f]/10 text-[#fdba74]"
              }`}
            >
              {message.text}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-[#a1a1a1]">
          <ShieldCheck className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
          محمي بواسطة Cloudflare Turnstile
        </div>
      </div>
    </div>
  );
}
