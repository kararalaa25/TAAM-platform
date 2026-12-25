import { NextRequest, NextResponse } from "next/server";
import { getR2Buckets } from "@/lib/cloudflare";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string; deliverableId: string }> }
) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase auth is not configured in this environment." },
      { status: 503 }
    );
  }

  const { id: orderId, deliverableId } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  // RLS ensures only buyer, seller, or admin can read this deliverable row.
  const { data: deliverable, error } = await supabase
    .from("order_deliverables")
    .select("id, order_id, r2_key, file_name, content_type")
    .eq("id", deliverableId)
    .eq("order_id", orderId)
    .single();

  if (error || !deliverable) {
    return NextResponse.json({ error: "FORBIDDEN_OR_NOT_FOUND" }, { status: 403 });
  }

  const { R2_PRIVATE } = await getR2Buckets();
  if (!R2_PRIVATE) {
    return NextResponse.json(
      { error: "R2_PRIVATE binding is unavailable." },
      { status: 503 }
    );
  }

  const object = await R2_PRIVATE.get(deliverable.r2_key);
  if (!object) {
    return NextResponse.json({ error: "FILE_NOT_FOUND" }, { status: 404 });
  }

  return new NextResponse(object.body as ReadableStream, {
    status: 200,
    headers: {
      "Content-Type": deliverable.content_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(deliverable.file_name)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
