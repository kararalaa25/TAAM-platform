"use client";

import { useEffect, useState } from "react";
import { Send, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { OrderMessage, OrderStatus } from "@/lib/orders";

export function OrderChat({
  orderId,
  orderStatus,
  currentUserId,
  initialMessages,
  isPreview,
}: {
  orderId: string;
  orderStatus: OrderStatus;
  currentUserId: string;
  initialMessages: OrderMessage[];
  isPreview: boolean;
}) {
  const [messages, setMessages] = useState<OrderMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isPreview) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`order-messages-${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_messages",
          filter: `order_id=eq.${orderId}`,
        },
        (payload) => {
          const msg = payload.new as OrderMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, isPreview]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setError(null);

    // Client-side preview mirrors the Postgres contact-leak trigger when awaiting_requirements.
    if (isPreview) {
      const normalized = body
        .toLowerCase()
        .replace(/[٠-٩۰-۹]/g, (ch) =>
          String(
            "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹".indexOf(ch) % 10
          )
        );
      if (
        orderStatus === "awaiting_requirements" &&
        /(07[3-9][0-9]{8}|\+?9647[3-9][0-9]{8}|wa\.me|t\.me|whatsapp|telegram|@[a-z0-9_]{3,}|واتساب|تيليجرام)/i.test(
          normalized.replace(/[\s\-().]+/g, "")
        )
      ) {
        setError(
          "يُمنع تبادل أرقام الهواتف أو وسائل التواصل الخارجية قبل بدء تنفيذ الطلب."
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          order_id: orderId,
          sender_id: currentUserId,
          body,
          is_system: false,
          created_at: new Date().toISOString(),
        },
      ]);
      setDraft("");
      return;
    }

    setSending(true);
    try {
      const supabase = createClient();
      const { data, error: insertErr } = await supabase
        .from("order_messages")
        .insert({
          order_id: orderId,
          sender_id: currentUserId,
          body,
          is_system: false,
        })
        .select("*")
        .single();

      if (insertErr) {
        if (insertErr.message.includes("CONTACT_LEAK_BLOCKED")) {
          setError(
            "يُمنع تبادل أرقام الهواتف أو وسائل التواصل الخارجية قبل بدء تنفيذ الطلب."
          );
        } else {
          setError(insertErr.message);
        }
        return;
      }

      if (data) {
        const msg = data as OrderMessage;
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
      }
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="flex flex-col rounded-3xl border border-white/10 bg-[#171717]">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
        <h2 className="text-base font-bold text-white">محادثة الطلب</h2>
        {orderStatus === "awaiting_requirements" && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#ec6b2f]/30 bg-[#ec6b2f]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#fdba74]">
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            ممنوع تبادل الأرقام قبل البدء
          </span>
        )}
      </div>

      <div className="max-h-[420px] min-h-[240px] space-y-3 overflow-y-auto px-6 py-5">
        {messages.map((msg) => {
          if (msg.is_system) {
            return (
              <div
                key={msg.id}
                className="mx-auto max-w-lg rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-2 text-center text-xs text-[#d4d4d4]"
              >
                {msg.body}
              </div>
            );
          }

          const mine = msg.sender_id === currentUserId;
          return (
            <div
              key={msg.id}
              className={`flex ${mine ? "justify-start" : "justify-end"}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-6 ${
                  mine
                    ? "bg-[#ec6b2f] text-white"
                    : "border border-white/10 bg-white/[0.05] text-[#f5f5f5]"
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.body}</p>
                <p
                  className={`mt-1 text-[10px] ${
                    mine ? "text-white/75" : "text-[#a1a1a1]"
                  }`}
                >
                  {new Date(msg.created_at).toLocaleTimeString("ar-IQ", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleSend}
        className="space-y-2 border-t border-white/[0.08] p-4"
      >
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300"
          >
            {error}
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="اكتب رسالتك هنا..."
            className="h-11 flex-1 rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="brand-pill inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-sm font-bold disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            إرسال
          </button>
        </div>
      </form>
    </section>
  );
}
