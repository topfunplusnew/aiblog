import { NextRequest, NextResponse } from 'next/server';
import { adminOrBotMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { invalidParamsResponse, successResponse } from '@/lib/response';
import Logger from '@/lib/logger';
import { translateArticleToEnglish } from '@/lib/translate';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const SOURCE_NAME = 'tmtpost';

interface TmtpostImportItem {
  external_id: string;
  source_url?: string;
  source_label?: string;
  title?: string;
  content: string;
  cover_image?: string;
  raw_payload?: unknown;
}

function normalizeExternalId(value: string): string {
  return value.trim().replace(/\.html$/i, '');
}

function parseExternalIds(searchParams: URLSearchParams): string[] {
  const raw = searchParams.get('external_ids') || '';
  if (!raw.trim()) {
    return [];
  }

  return Array.from(
    new Set(
      raw
        .split(',')
        .map((item) => normalizeExternalId(item))
        .filter(Boolean)
    )
  ).slice(0, 200);
}

function toJsonString(value: unknown): string {
  return JSON.stringify(value ?? {}, null, 0);
}

export async function GET(req: NextRequest) {
  const authResult = await adminOrBotMiddleware(req);
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  const { searchParams } = new URL(req.url);
  const externalIds = parseExternalIds(searchParams);
  if (externalIds.length > 0) {
    const existingExternalIds = externalIds.filter((externalId) =>
      dbOperations.article.findBySourceExternal(SOURCE_NAME, externalId) ||
      dbOperations.crawlItem.findBySourceAndExternalId(SOURCE_NAME, externalId)
    );

    return NextResponse.json(successResponse({
      source_name: SOURCE_NAME,
      existing_external_ids: existingExternalIds,
    }));
  }

  if (authResult.role !== 'admin') {
    return NextResponse.json(invalidParamsResponse('external_ids is required for bot access'), { status: 400 });
  }

  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '20', 10)));
  const jobs = dbOperations.crawlJob.getRecentBySource(SOURCE_NAME, limit);
  return NextResponse.json(successResponse(jobs));
}

export async function POST(req: NextRequest) {
  const authResult = await adminOrBotMiddleware(req);
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  let jobId: number | null = null;
  const stats = {
    discovered: 0,
    imported: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const body = await req.json();
    const query = typeof body.query === 'string' ? body.query : '';
    const subtype = typeof body.subtype === 'string' ? body.subtype : 'news';
    const items = Array.isArray(body.items) ? (body.items as TmtpostImportItem[]) : null;

    if (!items || items.length === 0) {
      return NextResponse.json(invalidParamsResponse('items array is required'));
    }

    const job = dbOperations.crawlJob.create({
      sourceName: SOURCE_NAME,
      query,
      subtype,
      requestedCount: Number(body.requested_count) || items.length,
    });
    jobId = job.id;
    stats.discovered = items.length;

    const importedArticles: Array<{ article_id: number; external_id: string }> = [];

    for (const item of items) {
      const externalId = typeof item.external_id === 'string' ? normalizeExternalId(item.external_id) : '';
      if (!externalId || !item.content?.trim()) {
        Logger.warn('TmtpostIngest', 'POST', '采集项缺少必要字段，已跳过', {
          jobId: job.id,
          externalId,
          hasContent: Boolean(item.content?.trim()),
          title: item.title || null,
        });
        stats.failed++;
        continue;
      }

      const existingArticle = dbOperations.article.findBySourceExternal(SOURCE_NAME, externalId);
      if (existingArticle) {
        Logger.info('TmtpostIngest', 'POST', '采集项已存在文章，跳过导入与翻译', {
          jobId: job.id,
          externalId,
          articleId: existingArticle.id,
          title: item.title || null,
        });
        stats.skipped++;
        continue;
      }

      const payloadJson = toJsonString(item.raw_payload ?? item);
      const existingCrawlItem = dbOperations.crawlItem.findBySourceAndExternalId(SOURCE_NAME, externalId);

      let crawlItemId: number;
      if (existingCrawlItem?.article_id) {
        Logger.info('TmtpostIngest', 'POST', '采集项已关联文章，跳过导入与翻译', {
          jobId: job.id,
          externalId,
          articleId: existingCrawlItem.article_id,
          title: item.title || null,
        });
        stats.skipped++;
        continue;
      }

      if (existingCrawlItem) {
        dbOperations.crawlItem.markProcessing(existingCrawlItem.id, {
          jobId: job.id,
          sourceUrl: item.source_url,
          title: item.title,
          rawPayload: payloadJson,
        });
        crawlItemId = existingCrawlItem.id;
      } else {
        const createdItem = dbOperations.crawlItem.create({
          jobId: job.id,
          sourceName: SOURCE_NAME,
          externalId,
          sourceUrl: item.source_url,
          title: item.title,
          rawPayload: payloadJson,
        });
        crawlItemId = createdItem.id;
      }

      try {
        Logger.info('TmtpostIngest', 'POST', '开始翻译并导入采集项', {
          jobId: job.id,
          externalId,
          title: item.title || null,
        });
        const translatedArticle = await translateArticleToEnglish({
          title: item.title,
          content: item.content,
        });
        const article = dbOperations.article.create({
          title: translatedArticle.title || undefined,
          title_en: null,
          source: item.source_label || '钛媒体',
          source_platform: SOURCE_NAME,
          source_url: item.source_url,
          external_id: externalId,
          import_job_id: job.id,
          cover_image: item.cover_image,
          content: translatedArticle.content,
          content_en: null,
        });

        dbOperations.crawlItem.markImported(crawlItemId, article.id);
        importedArticles.push({ article_id: article.id, external_id: externalId });
        Logger.info('TmtpostIngest', 'POST', '采集项翻译并导入成功', {
          jobId: job.id,
          externalId,
          articleId: article.id,
          translationApplied: translatedArticle.translationApplied,
        });
        stats.imported++;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        Logger.error('TmtpostIngest', 'POST', '采集项翻译或导入失败', error, {
          jobId: job.id,
          externalId,
          title: item.title || null,
        });
        dbOperations.crawlItem.markFailed(crawlItemId, message);
        stats.failed++;
      }
    }

    dbOperations.crawlJob.finish(job.id, {
      discoveredCount: stats.discovered,
      importedCount: stats.imported,
      skippedCount: stats.skipped,
      failedCount: stats.failed,
      status: 'completed',
    });

    const finishedJob = dbOperations.crawlJob.findById(job.id);
    Logger.info('TmtpostIngest', 'POST', '采集导入完成', {
      jobId: job.id,
      ...stats,
    });

    return NextResponse.json(
      successResponse({
        job: finishedJob,
        stats,
        imported_articles: importedArticles,
      }, 'TMTPost import completed')
    );
  } catch (error) {
    Logger.error('TmtpostIngest', 'POST', '采集导入异常', { error });

    if (jobId !== null) {
      dbOperations.crawlJob.finish(jobId, {
        discoveredCount: stats.discovered,
        importedCount: stats.imported,
        skippedCount: stats.skipped,
        failedCount: stats.failed + 1,
        status: 'failed',
        errorMessage: error instanceof Error ? error.message : String(error),
      });
    }

    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
