import { Suspense } from "react";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/marketplace/OnboardingForm";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export default async function OnboardingPage() {
  let userId = "preview-user";
  let initialFullName = "";
  let initialUsername = "";
  let initialBio = "";
  let initialPhone = "";
  let initialGovernorate = "بغداد";

  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/login?next=/onboarding");
    }

    userId = user.id;
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, username, bio, phone, governorate")
      .eq("id", user.id)
      .single();

    initialFullName =
      profile?.full_name ||
      String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "");
    initialUsername = profile?.username ?? "";
    initialBio = profile?.bio ?? "";
    initialPhone = profile?.phone ?? "";
    initialGovernorate = profile?.governorate ?? "بغداد";
  }

  return (
    <div className="px-4 py-14 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-lg animate-pulse rounded-3xl bg-white/5" />
        }
      >
        <OnboardingForm
          userId={userId}
          initialFullName={initialFullName}
          initialUsername={initialUsername}
          initialBio={initialBio}
          initialPhone={initialPhone}
          initialGovernorate={initialGovernorate}
        />
      </Suspense>
    </div>
  );
}
