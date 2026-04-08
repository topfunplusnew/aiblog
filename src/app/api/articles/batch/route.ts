import { NextRequest, NextResponse } from 'next/server';
import { adminOrBotMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, invalidParamsResponse } from '@/lib/response';
import Logger from '@/lib/logger';
import { translateArticleToEnglish } from '@/lib/translate';

export const runtime = 'nodejs';

/** 批量创建文章（仅 Bot 脚本或管理员可调用）
 *  请求体：{ articles: Array<{ title?, source?, content, cover_image? }> }
 *  每篇文章 content 为必填，其余可选
 */
export async function POST(req: NextRequest) {
  const authResult = await adminOrBotMiddleware(req);

  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const body = await req.json();
    const { articles } = body;

    if (!articles || !Array.isArray(articles) || articles.length === 0) {
      return NextResponse.json(invalidParamsResponse('articles 数组为必填项且不能为空'));
    }

    const results = {
      total: articles.length,   // 总数
      success: 0,               // 成功数
      failed: 0,                // 失败数
      article_ids: [] as number[] // 成功创建的文章ID列表
    };

    for (const articleData of articles) {
      try {
        // 每篇文章只校验正文内容是否存在
        if (!articleData.content) {
          results.failed++;
          continue;
        }

        const translatedArticle = await translateArticleToEnglish({
          title: articleData.title,
          content: articleData.content,
        });
        const article = dbOperations.article.create({
          title: translatedArticle.title || undefined,
          title_en: null,
          source: articleData.source,
          cover_image: articleData.cover_image,
          content: translatedArticle.content,
          content_en: null,
        });

        results.success++;
        results.article_ids.push(article.id);
      } catch (error) {
        Logger.error('ArticleBatch', 'POST', '批量创建单篇文章异常', error);
        results.failed++;
      }
    }

    return NextResponse.json(successResponse(results, '批量创建完成'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
