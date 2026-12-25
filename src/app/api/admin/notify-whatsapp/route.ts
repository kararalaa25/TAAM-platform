import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import {
  sendWhatsAppAdminAlert,
  sendWhatsAppMessage,
} from "@/lib/whatsapp";

const alertSchema = z.object({
  event: z.enum([
    "deposit",
    "withdrawal",
    "dispute",
    "new_service",
    "new_order",
    "new_request",
    "test",
  ]),
  amountIqd: z.number().int().nonnegative().optional(),
  reference: z.string().max(160).optional(),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase not configured" },
      { status: 503 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, error: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  let parsed: z.infer<typeof alertSchema>;
  try {
    parsed = alertSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid payload" },
      { status: 400 }
    );
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ??
    "https://tamm-marketplace.kararalkhafaji20.workers.dev"
  ).replace(/\/+$/, "");

  const amountText = parsed.amountIqd
    ? `${parsed.amountIqd.toLocaleString("en-US")} د.ع`
    : "";

  let adminText = "";
  let userConfirmText = "";

  switch (parsed.event) {
    case "deposit":
      adminText = `🔔 طلب إيداع جديد في تَمّ\nالمبلغ: ${amountText}\nالمرجع: ${parsed.reference ?? "-"}\nالمستخدم: ${user.email ?? user.id}\nالمراجعة: ${appUrl}/admin`;
      userConfirmText = `✅ تم استلام طلب الإيداع (${amountText}) بنجاح.\nالإدارة استلمت الإشعار وستراجع التحويل وتفعّل رصيدك في أقرب وقت ممكن.\nمنصة تَمّ`;
      break;
    case "withdrawal":
      adminText = `💸 طلب سحب جديد في تَمّ\nالمبلغ: ${amountText}\nالمرجع: ${parsed.reference ?? "-"}\nالمستخدم: ${user.email ?? user.id}\nالمراجعة: ${appUrl}/admin`;
      userConfirmText = `✅ تم استلام طلب السحب (${amountText}) بنجاح.\nالإدارة استلمت الإشعار وستقوم بتحويل المبلغ في أقرب وقت ممكن.\nمنصة تَمّ`;
      break;
    case "dispute":
      adminText = `⚠️ نزاع جديد مفتوح في تَمّ\nالطلب: ${parsed.reference ?? "-"}\nالمبلغ: ${amountText}\nالمراجعة: ${appUrl}/admin`;
      break;
    case "new_service":
      adminText = `📦 خدمة جديدة بانتظار المراجعة في تَمّ\nالعنوان: ${parsed.reference ?? "-"}\nالسعر: ${amountText}\nالمراجعة: ${appUrl}/admin`;
      break;
    case "new_order":
      adminText = `🛒 طلب جديد في تَمّ\nالطلب: ${parsed.reference ?? "-"}\nالمبلغ: ${amountText}\nالتفاصيل: ${appUrl}/admin`;
      break;
    case "new_request":
      adminText = `📢 طلب خدمة جديد على منصة تَمّ\nالعنوان: ${parsed.reference ?? "-"}\nالميزانية: ${amountText}\nالتصفح: ${appUrl}/requests`;
      break;
    case "test":
      adminText = `✅ اختبار إشعارات واتساب من منصة تَمّ بنجاح!\nلوحة الإدارة: ${appUrl}/admin`;
      break;
  }

  const adminResult = await sendWhatsAppAdminAlert(adminText);

  // Send confirmation back to the user if their profile has a phone number saved.
  if (userConfirmText) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("phone")
      .eq("id", user.id)
      .single();
    if (profile?.phone) {
      await sendWhatsAppMessage(profile.phone, userConfirmText).catch(() => {});
    }
  }

  if (!adminResult.ok) {
    return NextResponse.json(adminResult, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
