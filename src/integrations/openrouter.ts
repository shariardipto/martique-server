import { env } from "../config/env.js";
import { unavailable } from "../lib/api-error.js";

export const aiReady = () => Boolean(env.OPENROUTER_API_KEY && env.OPENROUTER_MODEL);

/** Asks the model for JSON. Free models sometimes wrap it in text, so the object is cut out. */
export async function askForJson(instructions: string, input: unknown, timeout = 20_000): Promise<unknown> {
  if (!aiReady()) throw unavailable("The AI helper isn't set up yet.", "AI_UNAVAILABLE");
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(timeout),
      headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.OPENROUTER_MODEL,
        temperature: 0.3,
        max_tokens: 1500,
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify(input) },
        ],
      }),
    });
    const body = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };
    const text = body.choices?.[0]?.message?.content ?? "";
    if (!response.ok || !text) throw new Error(body.error?.message ?? `status ${response.status}, empty answer`);
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch (error) {
    console.error("AI request failed:", error instanceof Error ? error.message : error);
    throw unavailable("The AI helper is busy right now. Please try again in a moment.", "AI_UNAVAILABLE");
  }
}
