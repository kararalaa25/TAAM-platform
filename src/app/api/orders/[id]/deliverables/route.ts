import { NextRequest, NextResponse } from "next/server";
import { getR2Buckets } from "@/lib/cloudflare";
import { DELIVERABLE_MAX_BYTES } from "@/lib/orders";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase auth is not configured in this environment." },
      { status: 503 }
    );
  }

  const { id: orderId } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .select("id, seller_id, status")
    .eq("id", orderId)
    .single();

  if (orderErr || !order) {
    return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
  }

  if (order.seller_id !== user.id) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  if (order.status !== "in_progress" && order.status !== "revision") {
    return NextResponse.json(
      { error: "INVALID_ORDER_STATE" },
      { status: 409 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const note = String(formData.get("note") ?? "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file field" }, { status: 400 });
  }

  if (file.size === 0 || file.size > DELIVERABLE_MAX_BYTES) {
    return NextResponse.json(
      { error: "File size must be between 1 byte and 25 MB." },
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

  const safeName = file.name.replace(/[^\w.\-\u0600-\u06FF ]+/g, "_").slice(0, 120) || "deliverable";
  const key = `deliverables/${orderId}/${crypto.randomUUID()}-${safeName}`;
  const bytes = await file.arrayBuffer();

  await R2_PRIVATE.put(key, bytes, {
    httpMetadata: {
      contentType: file.type || "application/octet-stream",
      cacheControl: "private, no-store",
    },
  });

  const { data: row, error: insertErr } = await supabase
    .from("order_deliverables")
    .insert({
      order_id: orderId,
      uploaded_by: user.id,
      r2_key: key,
      file_name: safeName,
      content_type: file.type || "application/octet-stream",
      size_bytes: file.size,
      note,
    })
    .select("*")
    .single();

  if (insertErr) {
    await R2_PRIVATE.delete(key);
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  return NextResponse.json({ deliverable: row });
}
