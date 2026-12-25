import { NextRequest, NextResponse } from "next/server";
import { getR2Buckets } from "@/lib/cloudflare";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { RECEIPT_ALLOWED_TYPES, RECEIPT_MAX_BYTES } from "@/lib/wallet";

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export async function POST(request: NextRequest) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase auth is not configured in this environment." },
      { status: 503 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file field" }, { status: 400 });
  }

  if (!(RECEIPT_ALLOWED_TYPES as readonly string[]).includes(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, WebP, and PDF receipts are allowed." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > RECEIPT_MAX_BYTES) {
    return NextResponse.json(
      { error: "Receipt size must be between 1 byte and 5 MB." },
      { status: 400 }
    );
  }

  const { R2_PRIVATE } = await getR2Buckets();
  if (!R2_PRIVATE) {
    return NextResponse.json(
      { error: "R2_PRIVATE binding is unavailable." },
      { status: 503 }
    );
  }

  const ext = EXT_BY_MIME[file.type] ?? "bin";
  const key = `receipts/${user.id}/${crypto.randomUUID()}.${ext}`;
  const bytes = await file.arrayBuffer();

  await R2_PRIVATE.put(key, bytes, {
    httpMetadata: {
      contentType: file.type,
      cacheControl: "private, no-store",
    },
  });

  return NextResponse.json({ key });
}
