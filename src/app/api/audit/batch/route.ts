import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, invalidParamsResponse } from '@/lib/response';

export async function POST(req: NextRequest) {
  const authResult = await adminMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const body = await req.json();
    const { article_ids, result, comment } = body;

    if (!article_ids || !Array.isArray(article_ids) || article_ids.length === 0) {
      return NextResponse.json(invalidParamsResponse('Article IDs array is required'));
    }

    if (!result || !['approved', 'rejected'].includes(result)) {
      return NextResponse.json(invalidParamsResponse('Result must be approved or rejected'));
    }

    const results = {
      total: article_ids.length,
      success: 0,
      failed: 0
    };

    const publishTime = result === 'approved' ? new Date().toISOString() : undefined;

    for (const articleId of article_ids) {
      try {
        const article = dbOperations.article.findById(parseInt(articleId));
        if (!article) {
          results.failed++;
          continue;
        }

        dbOperations.article.updateStatus(parseInt(articleId), result, publishTime);
        dbOperations.audit.create(
          parseInt(articleId),
          authResult.userId,
          result,
          comment
        );

        results.success++;
      } catch (error) {
        results.failed++;
      }
    }

    return NextResponse.json(successResponse(results, 'Batch audit completed'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
