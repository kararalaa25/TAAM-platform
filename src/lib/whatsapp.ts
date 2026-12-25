export interface WhatsAppSendResult {
  ok: boolean;
  error?: string;
}

export async function sendWhatsAppAdminAlert(
  message: string
): Promise<WhatsAppSendResult> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const adminNumber = process.env.ADMIN_WHATSAPP_NUMBER;

  if (!phoneNumberId || !accessToken || !adminNumber) {
    return { ok: false, error: "WhatsApp env vars are not configured." };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: adminNumber.replace(/[^\d]/g, ""),
          type: "text",
          text: { body: message.slice(0, 1000) },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, error: `Meta HTTP ${res.status}: ${errText}` };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}
