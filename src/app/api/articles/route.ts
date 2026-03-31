import { NextRequest, NextResponse } from 'next/server';
import { adminOrBotMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, invalidParamsResponse } from '@/lib/response';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') as 'approved' | 'pending' | 'rejected' | null;
    const category_id = searchParams.get('category_id');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    let articles;
    if (status === 'approved' || !status) {
      articles = dbOperations.article.getWithCategory(status || undefined);
    } else {
      articles = dbOperations.article.getAll(status || undefined);
    }

    if (category_id) {
      articles = articles.filter(a => a.category_id === parseInt(category_id));
    }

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

export async function POST(req: NextRequest) {
  const authResult = await adminOrBotMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const body = await req.json();
    const { title, subtitle, content, category_id, cover_image, reading_time } = body;

    if (!title || !content) {
      return NextResponse.json(invalidParamsResponse('Title and content are required'));
    }

    const article = dbOperations.article.create({
      title,
      subtitle,
      content,
      category_id,
      cover_image,
      reading_time,
      author_id: authResult.userId
    });

    return NextResponse.json(successResponse(article, 'Article created successfully'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
