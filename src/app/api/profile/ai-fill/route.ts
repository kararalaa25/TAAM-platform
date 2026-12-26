import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { IRAQI_GOVERNORATES } from "@/lib/constants";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_TEXT_CHARS = 4000;
const ALLOWED_AUDIO_MIME = [
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/aac",
  "audio/m4a",
  "audio/x-m4a",
  "video/webm",
];

const AiProfileSchema = z.object({
  transcript: z.string().default(""),
  full_name: z.string().nullable().default(null),
  username: z.string().nullable().default(null),
  governorate: z.string().nullable().default(null),
  bio: z.string().default(""),
});

const SYSTEM_PROMPT = [
  "You are an expert profile writer for Tamm, an Iraqi freelance marketplace.",
  "The user will speak and/or write about themselves in Arabic (including Iraqi dialect), English, or a MIX of both in the same sentence (code-switching, e.g. speaking Arabic and switching to English terms like HTML, CSS, React, Next.js, Figma, UI/UX, Full Stack, Node.js, Python, etc.).",
  "Understand both Arabic and English seamlessly and preserve exact technical terms, languages, frameworks, and tools in English.",
  "Return ONLY valid JSON with these exact keys (no markdown fences):",
  "- transcript: accurate transcription of what the user said (preserving mixed Arabic and English terms as spoken).",
  "- full_name: the user's full name ONLY if explicitly stated, otherwise null.",
  "- username: optional clean lowercase Latin username using only a-z, 0-9, and underscore (3-24 chars) derived from their name/role, or null if not enough info.",
  `- governorate: ONLY if the user mentions an Iraqi city/governorate, return the exact matching Arabic value from: ${IRAQI_GOVERNORATES.join("، ")}. Otherwise null.`,
  "- bio: a polished, natural, first-person profile bio matching the platform style, written strictly from what the user actually said (do NOT invent fake years, companies, or skills). Match the user's main language: if they mostly spoke Arabic (even with English tech words), write the bio in clear natural Arabic while keeping English tech terms like HTML, UI/UX, React, Full Stack intact. If they spoke entirely in English, write it in English. Keep it concise (2-5 sentences, max 500 chars), covering their role, skills/languages, what they do, and experience.",
].join("\n");

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function normalizeMimeType(raw: string): string {
  const base = raw.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base === "video/webm") return "audio/webm";
  if (base === "audio/x-m4a" || base === "audio/m4a") return "audio/mp4";
  return base;
}

function sanitizeUsername(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 24);
  return cleaned.length >= 3 ? cleaned : null;
}

function parseAiProfile(raw: string) {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const parsedUnknown: unknown = JSON.parse(cleaned);
  return AiProfileSchema.safeParse(parsedUnknown);
}

async function callGemini(
  apiKey: string,
  textInput: string,
  audioInline: { mime_type: string; data: string } | null
): Promise<string> {
  const parts: Array<Record<string, unknown>> = [{ text: SYSTEM_PROMPT }];
  if (textInput) {
    parts.push({ text: `User notes:\n${textInput}` });
  }
  if (audioInline) {
    parts.push({ inline_data: audioInline });
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(25000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`GEMINI_HTTP_${res.status}`);
  }

  const payload = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  return payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

async function callNvidia(apiKey: string, textInput: string): Promise<string> {
  const model =
    process.env.NVIDIA_MODEL || "nvidia/nemotron-3.5-lightning-30b-a3b";
  const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(25000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 1024,
      // shortcut: disables thinking tokens so structured JSON returns in <2s
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: textInput },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`NVIDIA_HTTP_${res.status}`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  return payload.choices?.[0]?.message?.content ?? "";
}

export async function POST(request: NextRequest) {
  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const nvidiaKey = process.env.NVIDIA_API_KEY;
  if (!geminiKey && !nvidiaKey) {
    return NextResponse.json(
      { error: "مفاتيح الذكاء الاصطناعي (GEMINI_API_KEY / NVIDIA_API_KEY) غير مهيأة بعد." },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "بيانات الطلب غير صالحة." }, { status: 400 });
  }

  const audio = formData.get("audio");
  const rawText = formData.get("text");
  const textInput = typeof rawText === "string" ? rawText.trim() : "";

  if (textInput.length > MAX_TEXT_CHARS) {
    return NextResponse.json(
      { error: `النص طويل جداً (الحد الأقصى ${MAX_TEXT_CHARS} حرف).` },
      { status: 400 }
    );
  }

  const hasAudio = audio instanceof File && audio.size > 0;
  if (!hasAudio && !textInput) {
    return NextResponse.json(
      { error: "يرجى تسجيل صوتك أو كتابة نبذة عن نفسك أولاً." },
      { status: 400 }
    );
  }

  let audioInline: { mime_type: string; data: string } | null = null;
  if (hasAudio) {
    if (audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "حجم التسجيل الصوتي يجب أن يكون أقل من 10 ميجابايت." },
        { status: 400 }
      );
    }

    const rawMime = audio.type.split(";")[0]?.trim().toLowerCase() ?? "";
    if (rawMime && !ALLOWED_AUDIO_MIME.includes(rawMime)) {
      return NextResponse.json(
        { error: "صيغة الصوت غير مدعومة." },
        { status: 400 }
      );
    }

    const buffer = await audio.arrayBuffer();
    audioInline = {
      mime_type: normalizeMimeType(rawMime || "audio/webm"),
      data: bytesToBase64(new Uint8Array(buffer)),
    };
  }

  let rawJson = "";
  let provider: "gemini" | "nvidia" = "gemini";

  if (geminiKey) {
    try {
      rawJson = await callGemini(geminiKey, textInput, audioInline);
      provider = "gemini";
    } catch {
      rawJson = "";
    }
  }

  // Fallback to NVIDIA Nemotron when Gemini fails/exhausts credits and text is available.
  if (!rawJson && nvidiaKey && textInput) {
    try {
      rawJson = await callNvidia(nvidiaKey, textInput);
      provider = "nvidia";
    } catch {
      rawJson = "";
    }
  }

  if (!rawJson) {
    const audioOnlyFallbackNote =
      audioInline && !textInput
        ? " (النسخة الاحتياطية NVIDIA تدعم النص فقط حالياً.)"
        : "";
    return NextResponse.json(
      {
        error: `فشل تحليل البيانات بالذكاء الاصطناعي. حاول مرة أخرى${audioOnlyFallbackNote}`,
      },
      { status: 502 }
    );
  }

  let validated;
  try {
    validated = parseAiProfile(rawJson);
  } catch {
    return NextResponse.json(
      { error: "لم يرجع الذكاء الاصطناعي نتيجة مفهومة. حاول مرة أخرى." },
      { status: 502 }
    );
  }

  if (!validated.success) {
    return NextResponse.json(
      { error: "تعذر قراءة بيانات الملف الشخصي الناتجة." },
      { status: 502 }
    );
  }

  const { transcript, full_name, username, governorate, bio } = validated.data;
  const matchedGovernorate =
    governorate &&
    (IRAQI_GOVERNORATES as readonly string[]).includes(governorate)
      ? governorate
      : null;

  return NextResponse.json({
    provider,
    transcript: transcript.trim(),
    full_name: full_name?.trim() || null,
    username: sanitizeUsername(username),
    governorate: matchedGovernorate,
    bio: bio.trim().slice(0, 600),
  });
}
