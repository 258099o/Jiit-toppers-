import 'server-only';

export type LlmProvider = { url: string; key: string; model: string };

/**
 * Which model gateway answers, if any: the Neon AI Gateway of this project's
 * branch (NEON_AI_GATEWAY_BASE_URL + NEON_AI_GATEWAY_TOKEN), or the Vercel AI
 * Gateway (AI_GATEWAY_API_KEY). AI_ASSISTANT_MODEL picks the model.
 */
export function llmProvider(): LlmProvider | null {
  const neonBase = process.env.NEON_AI_GATEWAY_BASE_URL?.trim().replace(/\/+$/, '');
  const neonToken = process.env.NEON_AI_GATEWAY_TOKEN?.trim();
  if (neonBase && neonToken) return { url: `${neonBase}/v1/chat/completions`, key: neonToken, model: process.env.AI_ASSISTANT_MODEL?.trim() || 'gemini-3-flash' };
  const vercelKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const model = process.env.AI_ASSISTANT_MODEL?.trim();
  if (vercelKey && model) return { url: 'https://ai-gateway.vercel.sh/v1/chat/completions', key: vercelKey, model };
  return null;
}
