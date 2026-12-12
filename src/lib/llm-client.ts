const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

/** Only transient provider/transport failures are eligible for the demo fallback. */
export class LLMTransientError extends Error {
  constructor(public readonly reason: string) { super(`LLM temporary failure: ${reason}`); this.name = "LLMTransientError"; }
}
export function demoFallbackReason(error: unknown): string | null {
  return process.env.DEMO_AI_FALLBACK === "true" && error instanceof LLMTransientError ? error.reason : null;
}
async function providerFetch(url: string, options: RequestInit): Promise<Response> {
  let response: Response;
  try { response = await fetch(url, options); }
  catch (error) {
    if (error instanceof TypeError || (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name))) throw new LLMTransientError("network");
    throw error;
  }
  if ([429, 502, 503, 504].includes(response.status)) throw new LLMTransientError(String(response.status));
  return response;
}

/** Call the configured provider; never fabricate a response on failure. */
export async function callLLM(systemPrompt: string, userMessage: string): Promise<string> {
  const provider = process.env.DEFAULT_LLM_PROVIDER?.toLowerCase();
  const result = provider === "gemini" && GEMINI_API_KEY ? await callGemini(systemPrompt, userMessage)
    : provider === "openai" && OPENAI_API_KEY ? await callOpenAI(systemPrompt, userMessage)
    : OPENAI_API_KEY ? await callOpenAI(systemPrompt, userMessage)
    : GEMINI_API_KEY ? await callGemini(systemPrompt, userMessage)
    : null;
  if (!result) throw new Error("LLM_UNAVAILABLE");
  return result;
}

async function callOpenAI(
  systemPrompt: string,
  userMessage: string
): Promise<string | null> {
  const response = await providerFetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(45000),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.3,
      max_tokens: 1024,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() ?? null;
}

async function callGemini(
  systemPrompt: string,
  userMessage: string
): Promise<string | null> {
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error("GEMINI_MODEL_INVALID");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await providerFetch(url, {
    method: "POST",
    signal: AbortSignal.timeout(45000),
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GEMINI_API_KEY || "",
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          parts: [{ text: userMessage }],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 1024,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error ${response.status}`);
  }

  const data = await response.json();
  return (
    data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null
  );
}
