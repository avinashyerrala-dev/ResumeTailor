import "server-only";

export type AiProvider = "openai" | "gemini" | "anthropic" | "deepseek";

const REQUEST_TIMEOUT_MS = 20_000;
const MAX_RETRIES = 1;

function currentProvider(): AiProvider {
  const value = (process.env.AI_PROVIDER || "openai").toLowerCase();
  if (value === "openai" || value === "gemini" || value === "anthropic" || value === "deepseek") {
    return value;
  }
  throw new Error("unsupported_ai_provider");
}

function extractJsonText(content: unknown) {
  if (typeof content !== "string") {
    throw new Error("invalid_ai_response");
  }

  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error("empty_ai_response");
  }

  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  }

  return trimmed;
}

async function withRetry<T>(fn: (attempt: number) => Promise<T>, attempt = 0): Promise<T> {
  try {
    return await fn(attempt);
  } catch (error) {
    if (attempt < MAX_RETRIES) {
      return withRetry(fn, attempt + 1);
    }
    throw error;
  }
}

async function fetchJson(
  url: string,
  init: RequestInit,
  retryableStatusCodes: number[] = [429],
): Promise<unknown> {
  return withRetry(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
        cache: "no-store",
      });

      if (!response.ok) {
        if (retryableStatusCodes.includes(response.status) || response.status >= 500) {
          throw new Error(`retryable_http_${response.status}`);
        }
        throw new Error(`ai_http_${response.status}`);
      }

      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  });
}

function openAiLikeUrl(provider: "openai" | "deepseek") {
  if (provider === "openai") {
    return process.env.OPENAI_API_URL ?? "https://api.openai.com/v1/chat/completions";
  }
  return process.env.DEEPSEEK_API_URL ?? "https://api.deepseek.com/v1/chat/completions";
}

function openAiLikeKey(provider: "openai" | "deepseek") {
  const key = provider === "openai" ? process.env.OPENAI_API_KEY : process.env.DEEPSEEK_API_KEY;
  if (!key) {
    throw new Error(provider === "openai" ? "missing_openai_api_key" : "missing_deepseek_api_key");
  }
  return key;
}

async function callOpenAiLike(
  provider: "openai" | "deepseek",
  model: string,
  systemPrompt: string,
  userPrompt: string,
  schemaHint?: string,
): Promise<unknown> {
  const finalSystemPrompt = [
    systemPrompt,
    "You must return strict JSON only. No markdown, no prose, no code fences.",
    schemaHint ? `Schema hint:\n${schemaHint}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const payload = await fetchJson(openAiLikeUrl(provider), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openAiLikeKey(provider)}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: finalSystemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  const content = (payload as any)?.choices?.[0]?.message?.content;
  return JSON.parse(extractJsonText(content));
}

async function callAnthropic(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  schemaHint?: string,
): Promise<unknown> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("missing_anthropic_api_key");
  }

  const finalSystemPrompt = [
    systemPrompt,
    "You must return strict JSON only. No markdown, no prose, no code fences.",
    schemaHint ? `Schema hint:\n${schemaHint}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const url = process.env.ANTHROPIC_API_URL ?? "https://api.anthropic.com/v1/messages";
  const payload = await fetchJson(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        temperature: 0,
        system: finalSystemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
    },
    [429, 529],
  );

  const content = (payload as any)?.content;
  const text = Array.isArray(content)
    ? content.find((item: any) => item?.type === "text")?.text
    : undefined;

  return JSON.parse(extractJsonText(text));
}

async function callGemini(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  schemaHint?: string,
): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("missing_gemini_api_key");
  }

  const finalSystemPrompt = [
    systemPrompt,
    "You must return strict JSON only. No markdown, no prose, no code fences.",
    schemaHint ? `Schema hint:\n${schemaHint}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const baseUrl = process.env.GEMINI_API_URL ?? "https://generativelanguage.googleapis.com/v1beta";
  const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payload = await fetchJson(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      systemInstruction: {
        role: "system",
        parts: [{ text: finalSystemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
      },
    }),
  });

  const text = (payload as any)?.candidates?.[0]?.content?.parts?.[0]?.text;
  return JSON.parse(extractJsonText(text));
}

export async function callAiJsonWithModel<T>(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  schemaHint?: string,
): Promise<T> {
  const provider = currentProvider();

  try {
    if (provider === "openai" || provider === "deepseek") {
      return (await callOpenAiLike(provider, model, systemPrompt, userPrompt, schemaHint)) as T;
    }

    if (provider === "anthropic") {
      return (await callAnthropic(model, systemPrompt, userPrompt, schemaHint)) as T;
    }

    return (await callGemini(model, systemPrompt, userPrompt, schemaHint)) as T;
  } catch {
    throw new Error("ai_provider_request_failed");
  }
}

export async function callAiJson<T>(
  systemPrompt: string,
  userPrompt: string,
  schemaHint?: string,
): Promise<T> {
  const defaultModel = process.env.AI_MODEL_EXTRACT || process.env.OPENAI_MODEL_EXTRACT || "gpt-4.1-mini";
  return callAiJsonWithModel<T>(defaultModel, systemPrompt, userPrompt, schemaHint);
}
