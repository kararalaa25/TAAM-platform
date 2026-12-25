import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { sendWhatsAppAdminAlert } from "@/lib/whatsapp";

const alertSchema = z.object({
  event: z.enum(["deposit", "withdrawal", "dispute", "test"]),
  amountIqd: z.number().int().nonnegative().optional(),
  reference: z.string().max(120).optional(),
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
    return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });
  }

  let parsed: z.infer<typeof alertSchema>;
  try {
    parsed = alertSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ??
    "https://tamm-marketplace.kararalkhafaji20.workers.dev"
  ).replace(/\/+$/, "");

  const amountText = parsed.amountIqd
    ? `${parsed.amountIqd.toLocaleString("en-US")} د.ع`
    : "";

  let text = "";
  switch (parsed.event) {
    case "deposit":
      text = `🔔 طلب إيداع جديد في تَمّ\nالمبلغ: ${amountText}\nالمرجع: ${parsed.reference ?? "-"}\nالمستخدم: ${user.email ?? user.id}\nالمراجعة: ${appUrl}/admin`;
      break;
    case "withdrawal":
      text = `💸 طلب سحب جديد في تَمّ\nالمبلغ: ${amountText}\nالمرجع: ${parsed.reference ?? "-"}\nالمستخدم: ${user.email ?? user.id}\nالمراجعة: ${appUrl}/admin`;
      break;
    case "dispute":
      text = `⚠️ نزاع جديد مفتوح في تَمّ\nالطلب: ${parsed.reference ?? "-"}\nالمبلغ: ${amountText}\nالمراجعة: ${appUrl}/admin`;
      break;
    case "test":
      text = `✅ اختبار إشعارات واتساب من منصة تَمّ بنجاح!\nلوحة الإدارة: ${appUrl}/admin`;
      break;
  }

  const result = await sendWhatsAppAdminAlert(text);
  if (!result.ok) {
    return NextResponse.json(result, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
