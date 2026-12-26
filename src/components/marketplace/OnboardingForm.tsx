"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Loader2,
  Mic,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import { IRAQI_GOVERNORATES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

function pickSupportedAudioMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function OnboardingForm({
  userId,
  initialFullName,
  initialUsername,
  initialBio,
  initialPhone,
  initialGovernorate,
}: {
  userId: string;
  initialFullName: string;
  initialUsername: string;
  initialBio: string;
  initialPhone: string;
  initialGovernorate: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") || "/services";
  const nextPath =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/services";

  const [mode, setMode] = useState<"manual" | "ai">("manual");
  const [fullName, setFullName] = useState(initialFullName);
  const [username, setUsername] = useState(initialUsername);
  const [bio, setBio] = useState(initialBio);
  const [phone, setPhone] = useState(initialPhone || "+9647");
  const [governorate, setGovernorate] = useState(
    initialGovernorate || IRAQI_GOVERNORATES[0]
  );

  // AI voice/text fill state
  const [aiNotes, setAiNotes] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiTranscript, setAiTranscript] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      stopTracks();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const clearAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setRecordSeconds(0);
  };

  const startRecording = async () => {
    setAiError(null);
    setAiSuccess(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setAiError("المتصفح لا يدعم تسجيل الصوت. يمكنك الكتابة في المربع أدناه.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      clearAudio();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size > 0) {
          setAudioBlob(blob);
          setAudioUrl(URL.createObjectURL(blob));
        }
        stopTracks();
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      stopTracks();
      setAiError("تعذر الوصول إلى الميكروفون. تأكد من منح الإذن ثم حاول مجدداً.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleAiGenerate = async () => {
    setAiError(null);
    setAiSuccess(false);

    if (recording) {
      setAiError("أوقف التسجيل أولاً قبل الضغط على Made by AI.");
      return;
    }

    if (!audioBlob && !aiNotes.trim()) {
      setAiError("سجّل صوتك أو اكتب نبذة مختصرة عن خبرتك ومهاراتك أولاً.");
      return;
    }

    setAiBusy(true);
    try {
      const formData = new FormData();
      if (audioBlob) {
        const ext = audioBlob.type.includes("mp4")
          ? "mp4"
          : audioBlob.type.includes("ogg")
            ? "ogg"
            : "webm";
        formData.append("audio", audioBlob, `profile-intro.${ext}`);
      }
      if (aiNotes.trim()) {
        formData.append("text", aiNotes.trim());
      }

      const res = await fetch("/api/profile/ai-fill", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        error?: string;
        transcript?: string;
        full_name?: string | null;
        username?: string | null;
        governorate?: string | null;
        bio?: string;
      };

      if (!res.ok) {
        setAiError(data.error || "حدث خطأ أثناء تحليل الصوت.");
        return;
      }

      if (data.full_name) setFullName(data.full_name);
      if (data.username) setUsername(data.username);
      if (data.governorate) setGovernorate(data.governorate);
      if (data.bio) setBio(data.bio);
      setAiTranscript(data.transcript || null);
      setAiSuccess(true);
    } catch {
      setAiError("تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.");
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedPhone = phone.replace(/[\s\-()]/g, "");
    if (!/^\+9647[3-9][0-9]{8}$/.test(normalizedPhone)) {
      setError(
        "يرجى إدخال رقم واتساب/هاتف عراقي صحيح بصيغة +9647XXXXXXXXX"
      );
      return;
    }

    if (fullName.trim().length < 2) {
      setError("يرجى إدخال الاسم الكامل.");
      return;
    }

    const cleanedUsername = username
      .trim()
      .toLowerCase()
      .replace(/^@+/, "");
    if (cleanedUsername && !/^[a-z0-9_]{3,24}$/.test(cleanedUsername)) {
      setError(
        "اسم المستخدم يجب أن يحتوي على 3–24 حرفاً إنجليزياً صغيراً أو أرقام أو (_)."
      );
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          username: cleanedUsername || null,
          bio: bio.trim(),
          phone: normalizedPhone,
          governorate,
        })
        .eq("id", userId);

      if (updateErr) {
        setError(
          updateErr.code === "23505"
            ? "اسم المستخدم محجوز بالفعل، اختر اسماً آخر."
            : updateErr.message
        );
        return;
      }

      router.push(nextPath);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg rounded-[1.75rem] border border-[var(--border)] bg-[var(--surface-glass)] p-1.5">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[1.4rem] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="mb-4 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent-ring)]">
            <Smartphone className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-black text-[var(--text)]">
            أكمل بيانات حسابك
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            املأ ملفك يدوياً أو تكلّم بالعربي أو الإنجليزي (أو الاثنين معاً) ليملأه الذكاء الاصطناعي لك.
          </p>
        </div>

        {/* Mode switcher: Manual vs AI */}
        <div
          role="tablist"
          aria-label="طريقة تعبئة الملف الشخصي"
          className="grid grid-cols-2 gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-glass)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "manual"}
            onClick={() => setMode("manual")}
            className={`h-9 rounded-full text-xs font-bold transition ${
              mode === "manual"
                ? "bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            تعبئة يدوية
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "ai"}
            onClick={() => setMode("ai")}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition ${
              mode === "ai"
                ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent-ring)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            تعبئة بالذكاء الاصطناعي
          </button>
        </div>

        {mode === "ai" && (
          <div className="space-y-3 rounded-2xl border border-[var(--accent-ring)] bg-[var(--accent-soft)] p-4">
            <p className="text-xs leading-5 text-[var(--text-soft)]">
              احچي براحتك بالعربي أو الإنجليزي أو مخلوط — مثال: «أني مطوّر Full Stack و UI/UX، أشتغل HTML و React و Figma، وعندي خبرة ببناء مواقع المتاجر».
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {!recording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--text)] transition hover:border-[var(--accent)]"
                >
                  <Mic className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  {audioBlob ? "إعادة التسجيل" : "ابدأ التسجيل الصوتي"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-red-600 px-4 text-xs font-bold text-white"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  إيقاف ({formatDuration(recordSeconds)})
                </button>
              )}

              {audioBlob && !recording && (
                <button
                  type="button"
                  onClick={clearAudio}
                  aria-label="حذف التسجيل"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {audioUrl && (
              <audio
                controls
                src={audioUrl}
                className="h-9 w-full"
                aria-label="معاينة التسجيل الصوتي"
              />
            )}

            <textarea
              value={aiNotes}
              onChange={(e) => setAiNotes(e.target.value)}
              rows={2}
              placeholder="أو اكتب هنا ملاحظات إضافية بالعربي / English..."
              className="w-full resize-none rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
            />

            <button
              type="button"
              onClick={handleAiGenerate}
              disabled={aiBusy || recording}
              className="brand-pill inline-flex h-10 w-full items-center justify-center gap-2 rounded-full text-xs font-bold disabled:opacity-60"
            >
              {aiBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  جارٍ تحليل كلامك...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Made by AI
                </>
              )}
            </button>

            {aiError && (
              <p role="alert" className="text-xs text-red-500">
                {aiError}
              </p>
            )}

            {aiSuccess && (
              <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs">
                <p className="font-bold text-[var(--accent)]">
                  تمت تعبئة الحقول بالأسفل — راجعها وعدّلها كما تريد قبل الحفظ.
                </p>
                {aiTranscript && (
                  <p className="text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-soft)]">النص المسموع: </span>
                    {aiTranscript}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="full-name"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
          >
            الاسم الكامل
          </label>
          <input
            id="full-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="مثال: أحمد علي"
            required
            className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label
            htmlFor="username"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
          >
            اسم المستخدم (اختياري)
          </label>
          <input
            id="username"
            type="text"
            dir="ltr"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="ahmed_ali"
            className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-start text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label
            htmlFor="bio"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
          >
            نبذة عنك ومهاراتك (تظهر في صفحتك العامة)
          </label>
          <textarea
            id="bio"
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="مثال: مطور Full Stack ومصمم UI/UX بخبرة في HTML و React و Figma..."
            maxLength={600}
            className="w-full resize-none rounded-2xl border border-[var(--border)] bg-[var(--surface-glass)] px-4 py-3 text-sm leading-6 text-[var(--text)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label
            htmlFor="phone"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
          >
            رقم الواتساب / الهاتف العراقي (إلزامي)
          </label>
          <input
            id="phone"
            type="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+9647701234567"
            required
            className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-start text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label
            htmlFor="governorate"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
          >
            المحافظة
          </label>
          <select
            id="governorate"
            value={governorate}
            onChange={(e) => setGovernorate(e.target.value)}
            className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-4 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
          >
            {IRAQI_GOVERNORATES.map((gov) => (
              <option key={gov} value={gov}>
                {gov}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="brand-pill h-12 w-full rounded-full text-sm font-bold disabled:opacity-60"
        >
          {busy ? "جارٍ الحفظ..." : "حفظ والمتابعة"}
        </button>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          لا يُعرض رقمك للعامة — يُستخدم للتواصل والإشعارات الرسمية فقط.
        </p>
      </form>
    </div>
  );
}
