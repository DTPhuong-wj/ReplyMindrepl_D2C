const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

/**
 * Multi-provider LLM client.
 * Priority: OpenAI → Gemini → Mock fallback.
 */
export async function callLLM(
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  try {
    if (OPENAI_API_KEY) {
      return await callOpenAI(systemPrompt, userMessage);
    }

    if (GEMINI_API_KEY) {
      return await callGemini(systemPrompt, userMessage);
    }

    return getMockFallback();
  } catch (error) {
    console.error("[LLM Client] Error calling LLM:", error);
    return getMockFallback();
  }
}

async function callOpenAI(
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.3,
      max_tokens: 1024,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${errorBody}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() ?? getMockFallback();
}

async function callGemini(
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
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
    const errorBody = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${errorBody}`);
  }

  const data = await response.json();
  return (
    data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? getMockFallback()
  );
}

function getMockFallback(): string {
  return JSON.stringify({
    intent: "OTHER",
    sentiment: "NEUTRAL",
    priority: "MEDIUM",
    confidence_score: 0.5,
    summary_reason: "Phân tích demo (không có API key)",
    draft_reply:
      "Cảm ơn bạn đã liên hệ! Chúng tôi đã ghi nhận yêu cầu và sẽ phản hồi sớm nhất có thể.",
    citations: [],
    suggested_action: "REPLY",
  });
}
