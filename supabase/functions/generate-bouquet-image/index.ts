// Buket önizlemesi için temsili AI fotoğrafı üretir ve public `images` bucket'ına yükleyip kalıcı URL döndürür.
//
// İki mod:
// 1) { prompt }  → Sunucu tarafı üretim: önce Cloudflare Workers AI (FLUX-1-schnell, ücretsiz günlük kota),
//    yoksa/başarısızsa Gemini (GEMINI_API_KEY varsa).
// 2) { image, mimeType } → Tarayıcının ücretsiz yedek sağlayıcıdan (Pollinations) aldığı görseli yalnızca kaydeder.
//
// Secret'lar (hepsi opsiyonel, en az bir sağlayıcı gerekir):
//   CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_IMAGE_MODEL,
//   GEMINI_API_KEY, GEMINI_IMAGE_MODEL, BOUQUET_AI_BUCKET
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DEFAULT_CF_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-image";
const MAX_PROMPT_LENGTH = 2000;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

type GeneratedImage = { mimeType: string; bytes: Uint8Array };
type ProviderResult = { image: GeneratedImage | null; error: string };

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Yalnızca gerçek JPEG/PNG/WebP içeriğini kabul eder (imza kontrolü). */
function sniffImageMime(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const riff = String.fromCharCode(...bytes.slice(0, 4));
  const webp = String.fromCharCode(...bytes.slice(8, 12));
  if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  return null;
}

function toImage(bytes: Uint8Array): GeneratedImage | null {
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;
  const mimeType = sniffImageMime(bytes);
  return mimeType ? { mimeType, bytes } : null;
}

async function generateWithCloudflare(prompt: string): Promise<ProviderResult> {
  const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const token = Deno.env.get("CLOUDFLARE_API_TOKEN");
  if (!accountId || !token) return { image: null, error: "cloudflare_not_configured" };
  const model = Deno.env.get("CLOUDFLARE_IMAGE_MODEL") || DEFAULT_CF_MODEL;

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ prompt, steps: 6 }),
    },
  );
  if (!res.ok) {
    console.error("Cloudflare image error", res.status, await res.text());
    return { image: null, error: `cloudflare_${res.status}` };
  }
  const contentType = res.headers.get("content-type") || "";
  if (contentType.startsWith("image/")) {
    const image = toImage(new Uint8Array(await res.arrayBuffer()));
    return image ? { image, error: "" } : { image: null, error: "cloudflare_invalid_image" };
  }
  const payload = await res.json();
  const b64 = payload?.result?.image;
  if (typeof b64 !== "string" || !b64) return { image: null, error: "cloudflare_no_image" };
  const image = toImage(base64ToBytes(b64));
  return image ? { image, error: "" } : { image: null, error: "cloudflare_invalid_image" };
}

async function generateWithGemini(prompt: string): Promise<ProviderResult> {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return { image: null, error: "gemini_not_configured" };
  const model = Deno.env.get("GEMINI_IMAGE_MODEL") || DEFAULT_GEMINI_MODEL;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      }),
    },
  );
  if (!res.ok) {
    const raw = await res.text();
    console.error("Gemini image error", res.status, raw);
    let status = "";
    try {
      status = String(JSON.parse(raw)?.error?.status ?? "");
    } catch {
      status = "";
    }
    return { image: null, error: `gemini_${res.status}${status ? `_${status}` : ""}` };
  }
  const payload = await res.json();
  const candidates = Array.isArray(payload?.candidates) ? payload.candidates : [];
  for (const candidate of candidates) {
    const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
    for (const part of parts) {
      const inline = part?.inlineData ?? part?.inline_data;
      if (typeof inline?.data === "string" && inline.data) {
        const image = toImage(base64ToBytes(inline.data));
        if (image) return { image, error: "" };
      }
    }
  }
  return { image: null, error: "gemini_no_image" };
}

async function storeImage(image: GeneratedImage): Promise<string | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return null;
  const bucket = Deno.env.get("BOUQUET_AI_BUCKET") || "images";
  const ext = image.mimeType === "image/jpeg" ? "jpg" : image.mimeType === "image/webp" ? "webp" : "png";
  const path = `bouquet-ai/${crypto.randomUUID()}.${ext}`;
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { error } = await admin.storage
    .from(bucket)
    .upload(path, image.bytes, { contentType: image.mimeType, upsert: false });
  if (error) {
    console.error("Storage upload error", error);
    return null;
  }
  return admin.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ url: null, error: "method_not_allowed" }, 405);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ url: null, error: "invalid_json" }, 400);
  }

  try {
    if (typeof body?.image === "string" && body.image) {
      let image: GeneratedImage | null = null;
      try {
        image = toImage(base64ToBytes(body.image));
      } catch {
        image = null;
      }
      if (!image) return json({ url: null, error: "invalid_image" }, 400);
      const url = await storeImage(image);
      return url ? json({ url, error: null, provider: "client" }) : json({ url: null, error: "upload_failed" }, 502);
    }

    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > MAX_PROMPT_LENGTH) return json({ url: null, error: "invalid_prompt" }, 400);

    const errors: string[] = [];
    for (const [provider, generate] of [
      ["cloudflare", generateWithCloudflare],
      ["gemini", generateWithGemini],
    ] as const) {
      const { image, error } = await generate(prompt);
      if (!image) {
        errors.push(error);
        continue;
      }
      const url = await storeImage(image);
      if (url) return json({ url, error: null, provider });
      errors.push("upload_failed");
    }
    return json({ url: null, error: errors.join(",") || "generation_failed" }, 502);
  } catch (err) {
    console.error("generate-bouquet-image failed", err);
    return json({ url: null, error: "unexpected_error" }, 500);
  }
});
