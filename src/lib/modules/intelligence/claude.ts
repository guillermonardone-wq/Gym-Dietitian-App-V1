import { getAnthropicApiKey, getAnthropicModel } from '@/lib/env';

type ClaudeTextBlock = {
  type: 'text';
  text: string;
};

type ClaudeResponse = {
  id?: string;
  content?: ClaudeTextBlock[];
  model?: string;
  stop_reason?: string | null;
  stop_sequence?: string | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
  error?: {
    message?: string;
    type?: string;
  };
};

export type ClaudeTextResult = {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  providerResponseId: string | null;
  stopReason: string | null;
  rawResponse: Record<string, unknown>;
};

export async function createClaudeTextCompletion({
  system,
  prompt,
  maxTokens = 4000,
}: {
  system: string;
  prompt: string;
  maxTokens?: number;
}): Promise<ClaudeTextResult> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': getAnthropicApiKey(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: getAnthropicModel(),
      max_tokens: maxTokens,
      system,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  const payload = (await response.json()) as ClaudeResponse;

  if (!response.ok) {
    throw new Error(
      payload.error?.message ||
        payload.error?.type ||
        'Claude guide generation failed.'
    );
  }

  const text = (payload.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n\n')
    .trim();

  if (!text) {
    throw new Error('Claude returned an empty guide.');
  }

  return {
    text,
    model: payload.model || getAnthropicModel(),
    inputTokens: payload.usage?.input_tokens || 0,
    outputTokens: payload.usage?.output_tokens || 0,
    providerResponseId: payload.id || null,
    stopReason: payload.stop_reason || null,
    rawResponse: payload as Record<string, unknown>,
  };
}
