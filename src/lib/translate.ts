import crypto from 'node:crypto';
import Logger from '@/lib/logger';

const DEFAULT_TRANSLATE_API_URL = 'https://openapi.youdao.com/api';
const DEFAULT_SOURCE_LANGUAGE = 'auto';
const DEFAULT_TARGET_LANGUAGE = 'en';
const DEFAULT_STARTUP_PROBE_TEXT = '应用启动翻译检测';
const STARTUP_PROBE_ONCE_KEY = '__AI_BLOG_TRANSLATION_STARTUP_PROBE_DONE__';
const DEFAULT_RETRY_COUNT = 3;
const DEFAULT_RETRY_BASE_DELAY_MS = 1200;
const DEFAULT_REQUEST_INTERVAL_MS = 800;
const TRANSLATION_QUEUE_KEY = '__AI_BLOG_TRANSLATION_QUEUE__';

interface YoudaoTranslateResponse {
  errorCode?: string;
  translation?: string[];
}

export class TranslationRequestError extends Error {
  errorCode?: string;

  constructor(message: string, errorCode?: string) {
    super(message);
    this.name = 'TranslationRequestError';
    this.errorCode = errorCode;
  }
}

function getAppKey(): string | null {
  return process.env.YOUDAO_TRANSLATE_APP_KEY?.trim() || null;
}

function getAppSecret(): string | null {
  return process.env.YOUDAO_TRANSLATE_APP_SECRET?.trim() || null;
}

function isTranslationEnabled(): boolean {
  return Boolean(getAppKey() && getAppSecret());
}

function getTranslateApiUrl(): string {
  return process.env.YOUDAO_TRANSLATE_API_URL?.trim() || DEFAULT_TRANSLATE_API_URL;
}

function getSourceLanguage(): string {
  return process.env.YOUDAO_TRANSLATE_FROM?.trim() || DEFAULT_SOURCE_LANGUAGE;
}

function getTargetLanguage(): string {
  return process.env.YOUDAO_TRANSLATE_TO?.trim() || DEFAULT_TARGET_LANGUAGE;
}

function getStartupProbeText(): string {
  return process.env.YOUDAO_TRANSLATE_STARTUP_PROBE_TEXT?.trim() || DEFAULT_STARTUP_PROBE_TEXT;
}

function getRetryCount(): number {
  const value = Number.parseInt(process.env.YOUDAO_TRANSLATE_RETRY_COUNT || '', 10);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_RETRY_COUNT;
}

function getRetryBaseDelayMs(): number {
  const value = Number.parseInt(process.env.YOUDAO_TRANSLATE_RETRY_BASE_DELAY_MS || '', 10);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_RETRY_BASE_DELAY_MS;
}

function getRequestIntervalMs(): number {
  const value = Number.parseInt(process.env.YOUDAO_TRANSLATE_REQUEST_INTERVAL_MS || '', 10);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_REQUEST_INTERVAL_MS;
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

function truncateForSign(text: string): string {
  if (text.length <= 20) {
    return text;
  }

  return `${text.slice(0, 10)}${text.length}${text.slice(-10)}`;
}

function buildSign(text: string, salt: string, curtime: string): string {
  const appKey = getAppKey();
  const appSecret = getAppSecret();
  if (!appKey || !appSecret) {
    throw new TranslationRequestError('Youdao translation credentials are missing');
  }

  const signStr = `${appKey}${truncateForSign(text)}${salt}${curtime}${appSecret}`;
  return crypto.createHash('sha256').update(signStr, 'utf8').digest('hex');
}

async function executeYoudaoTranslation(text: string): Promise<string> {
  const normalizedText = text.trim();
  if (!normalizedText) {
    Logger.debug('Translate', 'requestYoudaoTranslation', 'Skip empty translation text');
    return text;
  }

  const appKey = getAppKey();
  if (!appKey) {
    Logger.info('Translate', 'requestYoudaoTranslation', 'Translation skipped because app key is not configured');
    return text;
  }

  const salt = crypto.randomUUID();
  const curtime = Math.floor(Date.now() / 1000).toString();
  const sign = buildSign(text, salt, curtime);

  const body = new URLSearchParams();
  body.append('q', text);
  body.append('from', getSourceLanguage());
  body.append('to', getTargetLanguage());
  body.append('appKey', appKey);
  body.append('salt', salt);
  body.append('sign', sign);
  body.append('signType', 'v3');
  body.append('curtime', curtime);

  Logger.info('Translate', 'requestYoudaoTranslation', 'Requesting Youdao translation', {
    from: getSourceLanguage(),
    to: getTargetLanguage(),
    text: summarizeText(text),
  });

  const response = await fetch(getTranslateApiUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
    },
    body,
    cache: 'no-store',
  });

  const payload = await response.json() as YoudaoTranslateResponse;

  if (!response.ok) {
    Logger.error('Translate', 'requestYoudaoTranslation', 'Youdao request failed', null, {
      status: response.status,
      statusText: response.statusText,
      errorCode: payload.errorCode,
    });
    throw new TranslationRequestError(`Youdao translation request failed with status ${response.status}`, payload.errorCode);
  }

  if (payload.errorCode !== '0') {
    Logger.error('Translate', 'requestYoudaoTranslation', 'Youdao returned an error', null, payload);
    throw new TranslationRequestError(
      `Youdao translation failed with error code ${payload.errorCode || 'unknown'}`,
      payload.errorCode,
    );
  }

  const translatedText = payload.translation?.join('\n');
  if (!translatedText) {
    Logger.error('Translate', 'requestYoudaoTranslation', 'Youdao returned an invalid payload', null, payload);
    throw new TranslationRequestError('Youdao translation returned an invalid payload');
  }

  Logger.info('Translate', 'requestYoudaoTranslation', 'Youdao translation succeeded', {
    from: getSourceLanguage(),
    to: getTargetLanguage(),
    source: summarizeText(text),
    translated: summarizeText(translatedText),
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

async function requestYoudaoTranslation(text: string): Promise<string> {
  const maxRetries = getRetryCount();
  const baseDelayMs = getRetryBaseDelayMs();

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await enqueueTranslationRequest(() => executeYoudaoTranslation(text));
    } catch (error) {
      const isRetryable =
        error instanceof TranslationRequestError &&
        (error.errorCode === '411' || error.errorCode === '412');

      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }

      const delayMs = baseDelayMs * (attempt + 1);
      Logger.warn('Translate', 'requestYoudaoTranslation', 'Youdao rate limit reached, retrying translation', {
        errorCode: error.errorCode,
        attempt: attempt + 1,
        nextDelayMs: delayMs,
        text: summarizeText(text),
      });
      await sleep(delayMs);
    }
  }

  throw new TranslationRequestError('Youdao translation retry loop exited unexpectedly');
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

      return requestYoudaoTranslation(segment);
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

  Logger.info('Translate', 'translateArticleToEnglish', 'Starting article translation', {
    hasTitle: Boolean(article.title?.trim()),
    title: article.title ? summarizeText(article.title) : null,
    content: summarizeText(article.content),
    from: getSourceLanguage(),
    to: getTargetLanguage(),
  });

  try {
    const titleEn = article.title?.trim()
      ? await requestYoudaoTranslation(article.title)
      : null;
    const contentEn = await translateHtmlContent(article.content);

    Logger.info('Translate', 'translateArticleToEnglish', 'Finished article translation', {
      hasTitleTranslation: Boolean(titleEn),
      hasContentTranslation: Boolean(contentEn),
      titleTranslation: titleEn ? summarizeText(titleEn) : null,
      contentTranslation: contentEn ? summarizeText(contentEn) : null,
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
      error: error instanceof Error ? error.message : String(error),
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
    from: getSourceLanguage(),
    to: getTargetLanguage(),
  });

  try {
    const translated = await requestYoudaoTranslation(probeText);
    Logger.info('Translate', 'runStartupTranslationProbe', 'Startup translation probe succeeded', {
      source: summarizeText(probeText),
      translated: summarizeText(translated),
    });
  } catch (error) {
    Logger.error('Translate', 'runStartupTranslationProbe', 'Startup translation probe failed', error);
  }
}
