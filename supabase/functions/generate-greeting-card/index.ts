// Tebrik kartı metnini Gemini ile üretir.
// Anahtar yalnızca sunucu secret'ıdır: GEMINI_API_KEY.
// İsteğe bağlı model: GEMINI_TEXT_MODEL (varsayılan gemini-2.5-flash).
// İstemci anahtar göndermez. Çiçek listesi boşsa model tür adı uydurmaz.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DEFAULT_MODEL = "gemini-2.5-flash";
const MAX_BODY_CHARS = 16_000;
const ACTIONS = new Set(["generate", "shorter", "more_emotional", "regenerate"]);

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function clip(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function cleanCardText(raw: string): string {
  let text = raw.trim();
  text = text.replace(/^```[\w]*\n?/, "").replace(/\n?```$/, "").trim();
  if (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith("«") && text.endsWith("»"))
  ) {
    text = text.slice(1, -1).trim();
  }
  return text.slice(0, 1200);
}

function modelName(): string {
  const raw = Deno.env.get("GEMINI_TEXT_MODEL") || DEFAULT_MODEL;
  return /^[a-zA-Z0-9.\-]{1,80}$/.test(raw) ? raw : DEFAULT_MODEL;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ text: null, error: "method_not_allowed" }, 405);

  const declared = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_CHARS) {
    return json({ text: null, error: "body_too_large" }, 413);
  }

  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY_CHARS) return json({ text: null, error: "body_too_large" }, 413);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ text: null, error: "invalid_json" }, 400);
  }

  const action = clip(body.action, 32);
  if (!ACTIONS.has(action)) return json({ text: null, error: "invalid_action" }, 400);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json({ text: null, error: "gemini_not_configured" }, 503);

  const recipientName = clip(body.recipientName, 80);
  const flowers = clip(body.flowers, 800);
  const meanings = clip(body.meanings, 800);
  const currentText = clip(body.currentText, 2000);
  const specialNote = clip(body.specialNote, 500);
  const previousTexts = Array.isArray(body.previousTexts)
    ? body.previousTexts.map((item) => clip(item, 1500)).filter(Boolean).slice(-6)
    : [];

  const systemPrompt = [
    "Sen bir çiçekçi tebrik kartı yazarısın. Doğal ve akıcı Türkçe yaz.",
    "Kurallar:",
    "1. İlişki kategorisini (akraba, arkadaş, sevgilisi, iş arkadaşı vb.) hitap veya isim gibi yazma.",
    recipientName
      ? `2. Gönderilecek kişinin adı "${recipientName}". Gerektiğinde doğal biçimde kullan; aynı cümlede iki kez tekrarlama.`
      : "2. Kişi adı verilmemiş. Doğrudan bağlama uygun bir mesaj yaz.",
    "3. Özel not varsa anlamını koruyarak metne yedir. Notta olmayan kişisel detay uydurma.",
    "4. Yalnızca kart metnini döndür. Açıklama, başlık veya tırnak ekleme.",
    flowers
      ? "5. Yalnızca verilen çiçek listesindeki tür adlarını kullan. Listede olmayan tür uydurma."
      : "5. Çiçek listesi boş. Hiçbir çiçek türü adı uydurma; gerekirse 'bu buket' de.",
    "6. Cenaze ve Özür bağlamında neşeli veya abartılı dil kullanma. Resmi tonda aşırı samimiyet kullanma.",
    previousTexts.length > 0
      ? `7. Şu metinlerden farklı bir ifade kur:\n${previousTexts.map((t, i) => `${i + 1}. ${t}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const requestLine =
    action === "shorter"
      ? "İstek: Anlamı koruyarak 1-2 kısa cümleye indir."
      : action === "more_emotional"
        ? "İstek: Bağlama uygun duygusal yoğunluğu artırarak yeniden yaz. Cenaze ve Özürde saygı sınırını koru."
        : action === "regenerate"
          ? "İstek: Aynı bağlamla, farklı cümlelerle yeni bir kart metni yaz."
          : "İstek: Bağlama uygun ilk kart taslağını yaz.";

  const userPrompt = [
    `Aksiyon: ${action}`,
    `Amaç: ${clip(body.purpose, 80) || "Belirtilmedi"}`,
    `Alıcı yakınlığı (yalnızca ton için): ${clip(body.recipient, 80) || "Belirtilmedi"}`,
    `Mevsimsel karakter: ${clip(body.seasonalCharacter, 80) || "Belirtilmedi"}`,
    `Kart tonu: ${clip(body.cardTone, 40) || "Samimi"}`,
    `Buketteki çiçekler: ${flowers || "Belirtilmedi"}`,
    meanings ? `Çiçek anlamları: ${meanings}` : "",
    specialNote ? `Özel not: ${specialNote}` : "",
    currentText ? `Mevcut metin: ${currentText}` : "",
    requestLine,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName()}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: action === "regenerate" ? 0.9 : 0.7,
            maxOutputTokens: 400,
          },
        }),
      },
    );

    if (!res.ok) {
      console.error("[generate-greeting-card] Gemini status", res.status);
      return json({ text: null, error: `gemini_${res.status}` }, 502);
    }

    const data = await res.json();
    const candidate = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const text = typeof candidate === "string" ? cleanCardText(candidate) : "";
    if (!text) return json({ text: null, error: "empty_candidate" }, 502);
    return json({ text, error: null });
  } catch (err) {
    console.error("[generate-greeting-card] request failed", err instanceof Error ? err.message : "error");
    return json({ text: null, error: "gemini_request_failed" }, 502);
  }
});
