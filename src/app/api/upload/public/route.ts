import { NextRequest, NextResponse } from "next/server";
import { getPublicR2Url, getR2Buckets } from "@/lib/cloudflare";
import {
  PUBLIC_UPLOAD_ALLOWED_TYPES,
  PUBLIC_UPLOAD_MAX_BYTES,
} from "@/lib/constants";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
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

  if (
    !(PUBLIC_UPLOAD_ALLOWED_TYPES as readonly string[]).includes(file.type)
  ) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, and WebP images are allowed." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > PUBLIC_UPLOAD_MAX_BYTES) {
    return NextResponse.json(
      { error: "File size must be between 1 byte and 5 MB." },
      { status: 400 }
    );
  }

  const { R2_PUBLIC } = await getR2Buckets();
  if (!R2_PUBLIC) {
    return NextResponse.json(
      { error: "R2_PUBLIC binding is unavailable." },
      { status: 503 }
    );
  }

  const ext = EXT_BY_MIME[file.type] ?? "bin";
  const key = `services/${user.id}/${crypto.randomUUID()}.${ext}`;
  const bytes = await file.arrayBuffer();

  await R2_PUBLIC.put(key, bytes, {
    httpMetadata: {
      contentType: file.type,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  return NextResponse.json({
    key,
    url: getPublicR2Url(key),
  });
}
