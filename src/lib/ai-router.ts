export interface AiResult {
  text: string;
  provider: "gemini" | "groq" | "fallback";
}

interface GenerateOptions {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  timeoutMs?: number;
  fallbackText: string;
}

async function callGemini(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number,
  timeoutMs: number
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            maxOutputTokens: maxTokens,
            temperature: 0.35,
          },
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new Error("Empty Gemini response");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callGroq(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number,
  timeoutMs: number
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: 0.35,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Groq HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Empty Groq response");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cost-minimizing AI Router:
 * Primary: Gemini free tier (fast timeout)
 * Fallback: Groq free tier
 * Safety net: deterministic template/SQL text — core ERP never breaks.
 *
 * Strictly SERVER-ONLY. Never expose API keys to the browser.
 */
export async function generateWithAiFallback(options: GenerateOptions): Promise<AiResult> {
  const maxTokens = options.maxTokens ?? 260;
  const timeoutMs = options.timeoutMs ?? 7000;

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();

  if (geminiKey) {
    try {
      const text = await callGemini(
        geminiKey,
        options.systemPrompt,
        options.userPrompt,
        maxTokens,
        timeoutMs
      );
      return { text, provider: "gemini" };
    } catch {
      // Automatically fall back to Groq on 429, 5xx, timeout, or quota error
    }
  }

  if (groqKey) {
    try {
      const text = await callGroq(
        groqKey,
        options.systemPrompt,
        options.userPrompt,
        maxTokens,
        timeoutMs
      );
      return { text, provider: "groq" };
    } catch {
      // Fall through cleanly to deterministic SQL/template fallback
    }
  }

  return { text: options.fallbackText, provider: "fallback" };
}
