import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, invalidParamsResponse } from '@/lib/response';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authResult = await adminMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const articles = dbOperations.article.getAll('pending');

    const start = (page - 1) * limit;
    const end = start + limit;
    const paginatedArticles = articles.slice(start, end);

    return NextResponse.json(successResponse({
      data: paginatedArticles,
      pagination: {
        total: articles.length,
        page,
        limit,
        total_pages: Math.ceil(articles.length / limit)
      }
    }));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
