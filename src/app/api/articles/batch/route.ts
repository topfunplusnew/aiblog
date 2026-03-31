import { NextRequest, NextResponse } from 'next/server';
import { adminOrBotMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, invalidParamsResponse } from '@/lib/response';

export async function POST(req: NextRequest) {
  const authResult = await adminOrBotMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const body = await req.json();
    const { articles } = body;

    if (!articles || !Array.isArray(articles) || articles.length === 0) {
      return NextResponse.json(invalidParamsResponse('Articles array is required'));
    }

    const results = {
      total: articles.length,
      success: 0,
      failed: 0,
      article_ids: [] as number[]
    };

    for (const articleData of articles) {
      try {
        if (!articleData.title || !articleData.content) {
          results.failed++;
          continue;
        }

        const article = dbOperations.article.create({
          title: articleData.title,
          subtitle: articleData.subtitle,
          content: articleData.content,
          category_id: articleData.category_id,
          cover_image: articleData.cover_image,
          reading_time: articleData.reading_time,
          author_id: authResult.userId
        });

        results.success++;
        results.article_ids.push(article.id);
      } catch (error) {
        results.failed++;
      }
    }

    return NextResponse.json(successResponse(results, 'Batch create completed'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
