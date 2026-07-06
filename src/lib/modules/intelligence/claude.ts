import {
  getAnthropicApiKey,
  getAnthropicFallbackModel,
  getAnthropicModel,
} from '@/lib/env';
import logger from '@/lib/logger';

type ClaudeTextBlock = {
  type: string;
  text?: string;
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

// Refusal fallbacks are opt-in on the API; claude-fable-5 safety classifiers can
// decline benign-adjacent requests, so a declined call is transparently re-served
// by the fallback model inside the same request.
const SERVER_SIDE_FALLBACK_BETA = 'server-side-fallback-2026-06-01';

function isModelRejectedError(status: number, payload: ClaudeResponse): boolean {
  if (status === 404 && payload.error?.type === 'not_found_error') {
    return true;
  }

  return (
    status === 400 &&
    payload.error?.type === 'invalid_request_error' &&
    /model/i.test(payload.error?.message || '')
  );
}

async function requestClaudeCompletion({
  model,
  fallbackModel,
  system,
  prompt,
  maxTokens,
}: {
  model: string;
  fallbackModel: string | null;
  system: string;
  prompt: string;
  maxTokens: number;
}): Promise<{ status: number; payload: ClaudeResponse }> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-api-key': getAnthropicApiKey(),
    'anthropic-version': '2023-06-01',
  };

  const body: Record<string, unknown> = {
    model,
    max_tokens: maxTokens,
    system,
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
  };

  if (model === 'claude-fable-5' && fallbackModel && fallbackModel !== model) {
    headers['anthropic-beta'] = SERVER_SIDE_FALLBACK_BETA;
    body.fallbacks = [{ model: fallbackModel }];
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const payload = (await response.json()) as ClaudeResponse;
  return { status: response.status, payload };
}

export async function createClaudeTextCompletion({
  system,
  prompt,
  maxTokens = 4000,
}: {
  system: string;
  prompt: string;
  maxTokens?: number;
}): Promise<ClaudeTextResult> {
  const configuredModel = getAnthropicModel();
  const fallbackModel = getAnthropicFallbackModel();

  let { status, payload } = await requestClaudeCompletion({
    model: configuredModel,
    fallbackModel,
    system,
    prompt,
    maxTokens,
  });

  // If the configured model name is rejected by the API (typo, retired model,
  // unavailable tier), retry once on the fallback model instead of failing.
  if (
    status >= 400 &&
    isModelRejectedError(status, payload) &&
    fallbackModel &&
    fallbackModel !== configuredModel
  ) {
    logger.warn(
      {
        configuredModel,
        fallbackModel,
        error: payload.error?.message,
      },
      'Configured Anthropic model rejected by API; retrying with fallback model'
    );

    ({ status, payload } = await requestClaudeCompletion({
      model: fallbackModel,
      fallbackModel: null,
      system,
      prompt,
      maxTokens,
    }));
  }

  if (status >= 400) {
    throw new Error(
      payload.error?.message ||
        payload.error?.type ||
        'Claude guide generation failed.'
    );
  }

  if (payload.stop_reason === 'refusal') {
    throw new Error(
      'Claude declined to generate this guide (safety refusal). Review the intake data and prompt template.'
    );
  }

  const text = (payload.content || [])
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text as string)
    .join('\n\n')
    .trim();

  if (!text) {
    throw new Error('Claude returned an empty guide.');
  }

  return {
    text,
    model: payload.model || configuredModel,
    inputTokens: payload.usage?.input_tokens || 0,
    outputTokens: payload.usage?.output_tokens || 0,
    providerResponseId: payload.id || null,
    stopReason: payload.stop_reason || null,
    rawResponse: payload as Record<string, unknown>,
  };
}
