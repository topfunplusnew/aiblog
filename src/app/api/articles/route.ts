import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware, adminOrBotMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, invalidParamsResponse } from '@/lib/response';
import Logger from '@/lib/logger';
import { TranslationRequestError, translateArticleToEnglish } from '@/lib/translate';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 获取文章列表（公开接口）
 *  支持参数：
 *    status      - 状态筛选（默认 approved）
 *    category_id - 分类筛选
 *    q           - 关键词模糊搜索（匹配标题、来源、正文）
 *    page        - 页码（默认 1）
 *    limit       - 每页数量（默认 9）
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') as 'approved' | 'pending' | 'rejected' | null;
    const category_id = searchParams.get('category_id');
    const q = searchParams.get('q') || undefined;
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.max(1, parseInt(searchParams.get('limit') || '9'));

    const articles = dbOperations.article.getWithCategory({
      status: status || 'approved',
      categoryId: category_id ? parseInt(category_id) : undefined,
      searchQuery: q,
    });

    // 分页
    const total = articles.length;
    const start = (page - 1) * limit;
    const paginatedArticles = articles.slice(start, start + limit);

    return NextResponse.json(successResponse({
      data: paginatedArticles,
      pagination: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    }));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

/** 创建文章（仅 Bot 脚本或管理员可调用）
 *  必填：content（正文）
 *  可选：title、source、cover_image
 *  注意：分类在审核时由管理员标注，创建时不传
 */
export async function POST(req: NextRequest) {
  const authResult = await adminOrBotMiddleware(req);
  if (authResult instanceof NextResponse) return authResult;

  try {
    const body = await req.json();
    const { title, source, content, cover_image } = body;

    if (!content) {
      return NextResponse.json(invalidParamsResponse('content is required'));
    }

    const translatedArticle = await translateArticleToEnglish({ title, content });
    const article = dbOperations.article.create({
      title: translatedArticle.title || undefined,
      title_en: null,
      source,
      content: translatedArticle.content,
      content_en: null,
      cover_image,
    });
    return NextResponse.json(successResponse(article, 'Article created'));
  } catch (error) {
    Logger.error('Article', 'POST', '创建文章异常', error);
    if (error instanceof TranslationRequestError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

/** 清空所有文章（仅管理员），同时清理审核日志与爬取项的文章引用 */
export async function DELETE(req: NextRequest) {
  const authResult = await adminMiddleware(req);
  if (authResult instanceof NextResponse) return authResult;

  try {
    const deleted = dbOperations.article.deleteAll();
    Logger.info('Article', 'DELETE', '管理员清空所有文章', { deleted });
    return NextResponse.json(successResponse({ deleted }, '已清空所有文章'));
  } catch (error) {
    Logger.error('Article', 'DELETE', '清空文章异常', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
