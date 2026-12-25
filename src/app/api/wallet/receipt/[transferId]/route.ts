import { NextRequest, NextResponse } from "next/server";
import { getR2Buckets } from "@/lib/cloudflare";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ transferId: string }> }
) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase auth is not configured in this environment." },
      { status: 503 }
    );
  }

  const { transferId } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  // RLS guarantees only the transfer owner or an admin can read this row.
  const { data: transfer, error } = await supabase
    .from("wallet_transfers")
    .select("id, user_id, receipt_r2_key")
    .eq("id", transferId)
    .single();

  if (error || !transfer || !transfer.receipt_r2_key) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const { R2_PRIVATE } = await getR2Buckets();
  if (!R2_PRIVATE) {
    return NextResponse.json(
      { error: "R2_PRIVATE binding is unavailable." },
      { status: 503 }
    );
  }

  const object = await R2_PRIVATE.get(transfer.receipt_r2_key);
  if (!object) {
    return NextResponse.json({ error: "FILE_NOT_FOUND" }, { status: 404 });
  }

  const ext = transfer.receipt_r2_key.split(".").pop() || "bin";
  const contentType =
    object.httpMetadata?.contentType || "application/octet-stream";

  return new NextResponse(object.body as ReadableStream, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="receipt-${transfer.id}.${ext}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
