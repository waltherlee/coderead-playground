import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

// Some newer models reject `temperature` outright, and the SDK may add one by default.
const withoutTemperature: typeof fetch = (input, init) => {
  if (typeof init?.body === "string") {
    try {
      const body = JSON.parse(init.body);
      if ("temperature" in body) {
        delete body.temperature;
        return fetch(input, { ...init, body: JSON.stringify(body) });
      }
    } catch {}
  }
  return fetch(input, init);
};

export function resolveModel(req: Request): LanguageModel | null {
  const headerKey = req.headers.get("x-ai-key");
  const openaiModel = process.env.OPENAI_MODEL || "gpt-4o";
  const anthropicModel = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5";

  if (headerKey) {
    return req.headers.get("x-ai-provider") === "anthropic"
      ? createAnthropic({ apiKey: headerKey, fetch: withoutTemperature })(anthropicModel)
      : createOpenAI({ apiKey: headerKey, fetch: withoutTemperature })(openaiModel);
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const preferOpenAI = process.env.AI_PROVIDER === "openai";
  if (anthropicKey && !(preferOpenAI && openaiKey)) return createAnthropic({ apiKey: anthropicKey, fetch: withoutTemperature })(anthropicModel);
  if (openaiKey) return createOpenAI({ apiKey: openaiKey, fetch: withoutTemperature })(openaiModel);
  return null;
}
