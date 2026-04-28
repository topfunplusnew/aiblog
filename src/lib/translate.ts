import Logger from '@/lib/logger';

const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_TRANSLATE_MODEL = 'gpt-4.1';
const DEFAULT_STARTUP_PROBE_TEXT = '应用启动翻译检测';
const STARTUP_PROBE_ONCE_KEY = '__AI_BLOG_TRANSLATION_STARTUP_PROBE_DONE__';
const DEFAULT_RETRY_COUNT = 3;
const DEFAULT_RETRY_BASE_DELAY_MS = 1500;
const DEFAULT_REQUEST_INTERVAL_MS = 0;
const DEFAULT_REQUEST_TIMEOUT_MS = 15000;
const TRANSLATION_QUEUE_KEY = '__AI_BLOG_TRANSLATION_QUEUE__';

export const DEFAULT_OPENAI_TRANSLATION_SYSTEM_PROMPT = [
  'You are a professional translator for technology and business news articles.',
  'Translate the user-provided text into fluent, natural, publication-ready English.',
  'Preserve the original meaning, tone, facts, numbers, punctuation, and structure.',
  'If the input contains HTML, keep all HTML tags, attributes, links, and tag order unchanged.',
  'Translate only human-readable text. Do not add explanations, notes, summaries, or quotation marks.',
  'Keep product names, company names, person names, URLs, email addresses, code identifiers, and brand terms unchanged when translating them would be unnatural or misleading.',
  'If the source text is already English, return it as-is unless there are obvious grammar issues.',
  'Return only the translated text.',
].join('\n');

interface OpenAIChatCompletionResponse {
  id?: string;
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
  error?: {
    message?: string;
    type?: string;
    code?: string | number | null;
  };
}

interface TranslationRequestErrorOptions {
  status?: number;
  errorCode?: string;
  requestId?: string;
  retryAfterMs?: number;
  retryable?: boolean;
  details?: Record<string, unknown>;
}

export class TranslationRequestError extends Error {
  status?: number;
  errorCode?: string;
  requestId?: string;
  retryAfterMs?: number;
  retryable: boolean;
  details?: Record<string, unknown>;

  constructor(message: string, options: TranslationRequestErrorOptions = {}) {
    super(message);
    this.name = 'TranslationRequestError';
    this.status = options.status;
    this.errorCode = options.errorCode;
    this.requestId = options.requestId;
    this.retryAfterMs = options.retryAfterMs;
    this.retryable = options.retryable ?? false;
    this.details = options.details;
  }
}

function getApiKey(): string | null {
  return process.env.OPENAI_API_KEY?.trim() || null;
}

function isTranslationEnabled(): boolean {
  return Boolean(getApiKey());
}

function getOpenAIBaseUrl(): string {
  return (process.env.OPENAI_BASE_URL?.trim() || DEFAULT_OPENAI_BASE_URL).replace(/\/$/, '');
}

function getTranslateModel(): string {
  return process.env.OPENAI_TRANSLATE_MODEL?.trim() || DEFAULT_TRANSLATE_MODEL;
}

function getTranslationSystemPrompt(): string {
  return process.env.OPENAI_TRANSLATE_SYSTEM_PROMPT?.trim() || DEFAULT_OPENAI_TRANSLATION_SYSTEM_PROMPT;
}

function getStartupProbeText(): string {
  return process.env.OPENAI_TRANSLATE_STARTUP_PROBE_TEXT?.trim() || DEFAULT_STARTUP_PROBE_TEXT;
}

function getRetryCount(): number {
  const value = Number.parseInt(process.env.OPENAI_TRANSLATE_RETRY_COUNT || '', 10);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_RETRY_COUNT;
}

function getRetryBaseDelayMs(): number {
  const value = Number.parseInt(process.env.OPENAI_TRANSLATE_RETRY_BASE_DELAY_MS || '', 10);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_RETRY_BASE_DELAY_MS;
}

function getRequestIntervalMs(): number {
  const value = Number.parseInt(process.env.OPENAI_TRANSLATE_REQUEST_INTERVAL_MS || '', 10);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_REQUEST_INTERVAL_MS;
}

function getContentCountLimit(): number {
  const value = Number.parseInt(process.env.CONTENT_COUNT_LIMIT || '', 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function getPlainTextLength(content: string): number {
  return content.replace(/<[^>]+>/g, '').replace(/\s+/g, '').length;
}

function getRequestTimeoutMs(): number {
  const value = Number.parseInt(process.env.OPENAI_TRANSLATE_REQUEST_TIMEOUT_MS || '', 10);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_REQUEST_TIMEOUT_MS;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function summarizeText(text: string): { length: number; preview: string } {
  const normalized = text.replace(/\s+/g, ' ').trim();
  return {
    length: text.length,
    preview: normalized.slice(0, 80),
  };
}

function splitEdgeWhitespace(text: string): {
  leading: string;
  core: string;
  trailing: string;
} {
  const leading = text.match(/^\s*/)?.[0] || '';
  const trailing = text.match(/\s*$/)?.[0] || '';
  const core = text.slice(leading.length, text.length - trailing.length);

  return {
    leading,
    core,
    trailing,
  };
}

function parseRetryAfterMs(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return undefined;
  }

  const delayMs = timestamp - Date.now();
  return delayMs > 0 ? delayMs : undefined;
}

function parseJson<T>(value: string): T | null {
  if (!value.trim()) {
    return null;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function extractTranslatedText(payload: OpenAIChatCompletionResponse | null): string | null {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === 'string') {
    return content.trim() || null;
  }

  if (Array.isArray(content)) {
    const merged = content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
    return merged || null;
  }

  return null;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getUnknownProperty(value: unknown, key: string): unknown {
  if (!isRecord(value)) {
    return undefined;
  }

  return Reflect.get(value, key);
}

function getStringProperty(value: unknown, key: string): string | undefined {
  const raw = getUnknownProperty(value, key);
  if (typeof raw === 'string') {
    return raw;
  }

  if (typeof raw === 'number') {
    return String(raw);
  }

  return undefined;
}

function getNumberProperty(value: unknown, key: string): number | undefined {
  const raw = getUnknownProperty(value, key);
  return typeof raw === 'number' ? raw : undefined;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message || error.name;
  }

  if (typeof error === 'string') {
    return error;
  }

  return String(error);
}

function getErrorCause(error: unknown): unknown {
  if (error instanceof Error && 'cause' in error) {
    return error.cause;
  }

  return getUnknownProperty(error, 'cause');
}

function getErrorCode(error: unknown, depth = 0): string | undefined {
  if (depth > 5 || error === null || error === undefined) {
    return undefined;
  }

  const code =
    getStringProperty(error, 'code') ||
    getStringProperty(error, 'errno') ||
    getStringProperty(error, 'type');
  if (code) {
    return code;
  }

  return getErrorCode(getErrorCause(error), depth + 1);
}

function getErrorDiagnostics(error: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 4 || error === null || error === undefined) {
    return null;
  }

  if (error instanceof TranslationRequestError) {
    return {
      name: error.name,
      message: error.message,
      status: error.status ?? null,
      errorCode: error.errorCode ?? null,
      requestId: error.requestId ?? null,
      retryAfterMs: error.retryAfterMs ?? null,
      retryable: error.retryable,
      details: error.details ?? null,
      stack: error.stack ?? null,
    };
  }

  const diagnostics: Record<string, unknown> = {
    name: error instanceof Error ? error.name : typeof error,
    message: getErrorMessage(error),
  };

  for (const key of ['code', 'errno', 'type', 'syscall', 'address']) {
    const value = getStringProperty(error, key);
    if (value !== undefined) {
      diagnostics[key] = value;
    }
  }

  const port = getNumberProperty(error, 'port');
  if (port !== undefined) {
    diagnostics.port = port;
  }

  if (error instanceof Error && error.stack) {
    diagnostics.stack = error.stack;
  }

  const cause = getErrorCause(error);
  if (cause !== undefined) {
    diagnostics.cause = getErrorDiagnostics(cause, depth + 1) ?? String(cause);
  }

  return diagnostics;
}

function getFailureCategory(error: unknown): string {
  if (error instanceof TranslationRequestError) {
    if (error.status !== undefined) {
      return 'http_response_error';
    }

    if (error.errorCode === 'REQUEST_TIMEOUT') {
      return 'request_timeout';
    }

    return 'transport_error';
  }

  return 'unknown_error';
}

function getTranslationErrorLog(error: unknown): Record<string, unknown> {
  if (error instanceof TranslationRequestError) {
    return {
      name: error.name,
      message: error.message,
      status: error.status ?? null,
      errorCode: error.errorCode ?? null,
      requestId: error.requestId ?? null,
      retryAfterMs: error.retryAfterMs ?? null,
      retryable: error.retryable,
      details: error.details ?? null,
      diagnostics: getErrorDiagnostics(error),
    };
  }

  return {
    message: getErrorMessage(error),
    diagnostics: getErrorDiagnostics(error),
  };
}

async function executeOpenAITranslation(text: string): Promise<string> {
  const { leading, core, trailing } = splitEdgeWhitespace(text);
  if (!core) {
    Logger.debug('Translate', 'requestOpenAITranslation', 'Skip empty translation text');
    return text;
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    Logger.info('Translate', 'requestOpenAITranslation', 'Translation skipped because OPENAI_API_KEY is not configured');
    return text;
  }

  const model = getTranslateModel();
  const requestUrl = `${getOpenAIBaseUrl()}/chat/completions`;
  const timeoutMs = getRequestTimeoutMs();

  Logger.info('Translate', 'requestOpenAITranslation', 'Requesting OpenAI translation', {
    model,
    requestUrl,
    timeoutMs,
    text: summarizeText(core),
  });

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const startedAt = Date.now();

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          {
            role: 'system',
            content: getTranslationSystemPrompt(),
          },
          {
            role: 'user',
            content: core,
          },
        ],
      }),
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const failureMessage = timedOut
      ? `OpenAI translation request timed out after ${timeoutMs}ms`
      : `OpenAI translation request failed before receiving a response: ${getErrorMessage(error)}`;
    const errorCode = timedOut ? 'REQUEST_TIMEOUT' : getErrorCode(error);
    const details = {
      failureCategory: timedOut ? 'request_timeout' : 'transport_error',
      requestUrl,
      model,
      timeoutMs,
      durationMs,
      text: summarizeText(core),
      diagnostics: getErrorDiagnostics(error),
    };

    Logger.error(
      'Translate',
      'requestOpenAITranslation',
      'OpenAI request failed before receiving a response',
      error,
      details,
    );

    throw new TranslationRequestError(failureMessage, {
      errorCode,
      retryable: true,
      details,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  const durationMs = Date.now() - startedAt;
  const requestId = response.headers.get('x-request-id')?.trim() || undefined;
  const rawPayload = await response.text();
  const payload = parseJson<OpenAIChatCompletionResponse>(rawPayload);

  if (!response.ok) {
    const errorCode = payload?.error?.code != null ? String(payload.error.code) : undefined;
    const message = payload?.error?.message || rawPayload.trim() || 'Unknown OpenAI error';
    const retryAfterMs = parseRetryAfterMs(response.headers.get('retry-after'));
    const details = {
      failureCategory: 'http_response_error',
      requestUrl,
      model,
      durationMs,
      requestId: requestId ?? null,
      status: response.status,
      statusText: response.statusText,
      retryAfterMs: retryAfterMs ?? null,
      responseBodyPreview: rawPayload.trim().slice(0, 1000),
      text: summarizeText(core),
    };

    Logger.error('Translate', 'requestOpenAITranslation', 'OpenAI request returned a non-success response', null, details);

    throw new TranslationRequestError(
      `OpenAI translation request failed with status ${response.status}: ${message}`,
      {
        status: response.status,
        errorCode,
        requestId,
        retryAfterMs,
        retryable: isRetryableStatus(response.status),
        details,
      },
    );
  }

  const translatedCore = extractTranslatedText(payload);
  if (!translatedCore) {
    const details = {
      failureCategory: 'invalid_payload',
      requestUrl,
      model,
      durationMs,
      requestId: requestId ?? null,
      payloadPreview: rawPayload.trim().slice(0, 1000),
      text: summarizeText(core),
    };

    Logger.error('Translate', 'requestOpenAITranslation', 'OpenAI returned an invalid payload', null, details);

    throw new TranslationRequestError('OpenAI translation returned an invalid payload', {
      requestId,
      details,
    });
  }

  const translatedText = `${leading}${translatedCore}${trailing}`;

  Logger.info('Translate', 'requestOpenAITranslation', 'OpenAI translation succeeded', {
    model: payload?.model || model,
    requestUrl,
    durationMs,
    requestId: payload?.id || requestId || null,
    source: summarizeText(core),
    translated: summarizeText(translatedCore),
  });

  return translatedText;
}

async function enqueueTranslationRequest<T>(task: () => Promise<T>): Promise<T> {
  const globalState = globalThis as typeof globalThis & {
    [TRANSLATION_QUEUE_KEY]?: Promise<void>;
  };

  const previous = globalState[TRANSLATION_QUEUE_KEY] || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalState[TRANSLATION_QUEUE_KEY] = previous.then(() => current);

  await previous;

  try {
    const result = await task();
    const intervalMs = getRequestIntervalMs();
    if (intervalMs > 0) {
      await sleep(intervalMs);
    }
    return result;
  } finally {
    release();
  }
}

async function requestOpenAITranslation(text: string): Promise<string> {
  const maxRetries = getRetryCount();
  const baseDelayMs = getRetryBaseDelayMs();

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await enqueueTranslationRequest(() => executeOpenAITranslation(text));
    } catch (error) {
      const isRetryable = !(error instanceof TranslationRequestError) || error.retryable;

      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }

      const delayMs = error instanceof TranslationRequestError && error.retryAfterMs
        ? error.retryAfterMs
        : baseDelayMs * (attempt + 1);

      Logger.warn('Translate', 'requestOpenAITranslation', 'OpenAI translation request failed and will be retried', {
        attempt: attempt + 1,
        maxRetries,
        nextDelayMs: delayMs,
        failureCategory: getFailureCategory(error),
        text: summarizeText(text),
        error: getTranslationErrorLog(error),
      });
      await sleep(delayMs);
    }
  }

  throw new TranslationRequestError('OpenAI translation retry loop exited unexpectedly');
}

async function translateHtmlContent(html: string): Promise<string> {
  const segments = html.split(/(<[^>]+>)/g);
  const textSegmentCount = segments.filter((segment) => segment && !segment.startsWith('<') && segment.trim()).length;
  Logger.info('Translate', 'translateHtmlContent', 'Translating HTML content segments', {
    segments: textSegmentCount,
    html: summarizeText(html),
  });

  const translatedSegments = await Promise.all(
    segments.map(async (segment) => {
      if (!segment || segment.startsWith('<')) {
        return segment;
      }

      if (!segment.trim()) {
        return segment;
      }

      return requestOpenAITranslation(segment);
    }),
  );

  return translatedSegments.join('');
}

export async function translateArticleToEnglish(article: {
  title?: string | null;
  content: string;
}): Promise<{
  title: string | null;
  content: string;
  translationApplied: boolean;
}> {
  if (!isTranslationEnabled()) {
    Logger.info('Translate', 'translateArticleToEnglish', 'Translation disabled, storing original article content');
    return {
      title: article.title?.trim() || null,
      content: article.content,
      translationApplied: false,
    };
  }

  const contentLimit = getContentCountLimit();
  if (contentLimit > 0) {
    const contentLength = getPlainTextLength(article.content);
    if (contentLength <= contentLimit) {
      Logger.info('Translate', 'translateArticleToEnglish', 'Skip translation because content length is within CONTENT_COUNT_LIMIT', {
        contentLength,
        contentLimit,
      });
      return {
        title: article.title?.trim() || null,
        content: article.content,
        translationApplied: false,
      };
    }
  }

  Logger.info('Translate', 'translateArticleToEnglish', 'Starting article translation', {
    hasTitle: Boolean(article.title?.trim()),
    title: article.title ? summarizeText(article.title) : null,
    content: summarizeText(article.content),
    model: getTranslateModel(),
  });

  try {
    const titleEn = article.title?.trim()
      ? await requestOpenAITranslation(article.title.trim())
      : null;
    const contentEn = await translateHtmlContent(article.content);

    Logger.info('Translate', 'translateArticleToEnglish', 'Finished article translation', {
      hasTitleTranslation: Boolean(titleEn),
      hasContentTranslation: Boolean(contentEn),
      titleTranslation: titleEn ? summarizeText(titleEn) : null,
      contentTranslation: contentEn ? summarizeText(contentEn) : null,
      model: getTranslateModel(),
    });

    return {
      title: titleEn,
      content: contentEn,
      translationApplied: true,
    };
  } catch (error) {
    Logger.warn('Translate', 'translateArticleToEnglish', 'Translation failed, storing original article content', {
      title: article.title ? summarizeText(article.title) : null,
      content: summarizeText(article.content),
      model: getTranslateModel(),
      error: getTranslationErrorLog(error),
    });
    return {
      title: article.title?.trim() || null,
      content: article.content,
      translationApplied: false,
    };
  }
}

export async function runStartupTranslationProbe(): Promise<void> {
  const globalState = globalThis as typeof globalThis & {
    [STARTUP_PROBE_ONCE_KEY]?: boolean;
  };

  if (globalState[STARTUP_PROBE_ONCE_KEY]) {
    return;
  }
  globalState[STARTUP_PROBE_ONCE_KEY] = true;

  const probeText = getStartupProbeText();

  if (!isTranslationEnabled()) {
    Logger.info('Translate', 'runStartupTranslationProbe', 'Startup translation probe skipped because translation is disabled', {
      probeText,
    });
    return;
  }

  Logger.info('Translate', 'runStartupTranslationProbe', 'Running startup translation probe', {
    probeText,
    model: getTranslateModel(),
    timeoutMs: getRequestTimeoutMs(),
  });

  try {
    const translated = await requestOpenAITranslation(probeText);
    Logger.info('Translate', 'runStartupTranslationProbe', 'Startup translation probe succeeded', {
      source: summarizeText(probeText),
      translated: summarizeText(translated),
      model: getTranslateModel(),
    });
  } catch (error) {
    Logger.error('Translate', 'runStartupTranslationProbe', 'Startup translation probe failed', error, {
      probeText,
      model: getTranslateModel(),
      error: getTranslationErrorLog(error),
    });
  }
}
