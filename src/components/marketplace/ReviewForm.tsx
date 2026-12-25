"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function StarSelector({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-[#d4d4d4]">{label}</span>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${n} من 5`}
            aria-pressed={value >= n}
            className="p-0.5 transition hover:scale-110"
          >
            <Star
              className={`h-5 w-5 ${
                n <= value
                  ? "fill-[#ec6b2f] text-[#ec6b2f]"
                  : "text-white/20"
              }`}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ReviewForm({
  orderId,
  isBuyer,
  isSeller,
  isPreview,
}: {
  orderId: string;
  isBuyer: boolean;
  isSeller: boolean;
  isPreview: boolean;
}) {
  const [quality, setQuality] = useState(5);
  const [communication, setCommunication] = useState(5);
  const [ontime, setOntime] = useState(5);
  const [comment, setComment] = useState("");
  const [submittedReview, setSubmittedReview] = useState<{
    id: string;
    avg: number;
    comment: string;
    reply: string | null;
  } | null>(null);
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const avg = (quality + communication + ontime) / 3;

    if (isPreview) {
      setSubmittedReview({
        id: "preview-review",
        avg,
        comment: comment.trim(),
        reply: null,
      });
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error: rpcErr } = await supabase.rpc("submit_review", {
        p_order_id: orderId,
        p_quality: quality,
        p_communication: communication,
        p_ontime: ontime,
        p_comment: comment.trim(),
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      const row = data as { id: string; rating_avg: number; comment: string };
      setSubmittedReview({
        id: row.id,
        avg: Number(row.rating_avg ?? avg),
        comment: row.comment ?? comment.trim(),
        reply: null,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittedReview || !replyText.trim()) return;
    setError(null);

    if (isPreview) {
      setSubmittedReview({ ...submittedReview, reply: replyText.trim() });
      setReplyText("");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error: rpcErr } = await supabase.rpc("reply_to_review", {
        p_review_id: submittedReview.id,
        p_reply: replyText.trim(),
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      setSubmittedReview({ ...submittedReview, reply: replyText.trim() });
      setReplyText("");
    } finally {
      setBusy(false);
    }
  };

  if (submittedReview) {
    return (
      <section className="rounded-3xl border border-emerald-500/25 bg-[#171717] p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">تقييم الطلب</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ec6b2f]/15 px-3 py-1 text-xs font-bold text-[#ec6b2f]">
            <Star className="h-3.5 w-3.5 fill-[#ec6b2f]" aria-hidden="true" />
            {submittedReview.avg.toFixed(1)} / 5
          </span>
        </div>
        {submittedReview.comment && (
          <p className="mt-3 text-sm leading-6 text-[#d4d4d4]">
            {submittedReview.comment}
          </p>
        )}
        {submittedReview.reply ? (
          <div className="mt-4 rounded-2xl border-s-2 border-[#ec6b2f] bg-white/[0.03] p-3.5 text-sm text-[#d4d4d4]">
            <p className="text-xs font-bold text-[#ec6b2f]">رد البائع:</p>
            <p className="mt-1">{submittedReview.reply}</p>
          </div>
        ) : (
          isSeller && (
            <form onSubmit={handleReply} className="mt-4 flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="أضف رد البائع على التقييم..."
                className="h-10 flex-1 rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm text-white outline-none focus:border-[#ec6b2f]"
              />
              <button
                type="submit"
                disabled={busy || !replyText.trim()}
                className="brand-pill h-10 shrink-0 rounded-full px-5 text-xs font-bold disabled:opacity-50"
              >
                إرسال الرد
              </button>
            </form>
          )
        )}
      </section>
    );
  }

  if (!isBuyer) return null;

  return (
    <form
      onSubmit={handleSubmitReview}
      className="rounded-3xl border border-[#ec6b2f]/30 bg-[#171717] p-6"
    >
      <h2 className="text-base font-bold text-white">
        قيّم تجربتك مع البائع
      </h2>
      <p className="mt-1 text-xs text-[#a1a1a1]">
        تقييمك يُحتسب مباشرة ضمن متوسط تقييم الخدمة والبائع.
      </p>

      <div className="mt-4 space-y-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
        <StarSelector label="جودة العمل" value={quality} onChange={setQuality} />
        <StarSelector
          label="التواصل والسرعة"
          value={communication}
          onChange={setCommunication}
        />
        <StarSelector
          label="الالتزام بالموعد"
          value={ontime}
          onChange={setOntime}
        />
      </div>

      <textarea
        rows={3}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="اكتب رأيك حول الخدمة (اختياري)..."
        className="mt-4 w-full rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
      />

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="brand-pill mt-4 inline-flex h-11 items-center justify-center rounded-full px-7 text-sm font-bold disabled:opacity-50"
      >
        {busy ? "جارٍ الإرسال..." : "إرسال التقييم"}
      </button>
    </form>
  );
}
