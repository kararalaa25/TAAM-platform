import { NextRequest, NextResponse } from "next/server";
import { verifyTurnstileToken } from "@/lib/turnstile";

export async function POST(request: NextRequest) {
  let token: string | undefined;
  try {
    const body = (await request.json()) as { token?: string };
    token = body.token;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const remoteIp = request.headers.get("cf-connecting-ip");
  const result = await verifyTurnstileToken(token, remoteIp);

  if (!result.success) {
    return NextResponse.json(
      { success: false, errorCodes: result.errorCodes ?? ["invalid-token"] },
      { status: 403 }
    );
  }

  return NextResponse.json({ success: true });
}
