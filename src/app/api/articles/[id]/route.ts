import { NextRequest, NextResponse } from 'next/server';
import { adminOrBotMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, notFoundResponse } from '@/lib/response';
import Logger from '@/lib/logger';
import { TranslationRequestError, translateArticleToEnglish } from '@/lib/translate';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** 获取单篇文章详情（公开接口），附带分类名称 */
export async function GET(req: Request, context: RouteContext) {
  Logger.info('Article', 'GET', '获取文章详情');

  try {
    const { id } = await context.params;
    const article = dbOperations.article.findById(parseInt(id));

    if (!article) {
      Logger.warn('Article', 'GET', '文章不存在', { articleId: id });
      return NextResponse.json(notFoundResponse('Article'));
    }

    // 附带分类名称，方便前端直接展示
    const category = article.category_id ? dbOperations.category.findById(article.category_id) : null;
    const articleWithCategory = {
      ...article,
      category_name: category?.name || null
    };

    Logger.info('Article', 'GET', '获取成功', { articleId: id });
    return NextResponse.json(successResponse(articleWithCategory));
  } catch (error) {
    Logger.error('Article', 'GET', '获取异常', { error });
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

/** 更新文章（仅 Bot 脚本或管理员可调用）
 *  可更新字段：title（标题）、source（来源）、content（正文）、cover_image（封面图）
 *  如果标题或正文变更，会自动重新生成英文标题和英文正文
 *  注意：分类通过审核接口设置，此处不支持修改 category_id
 */
export async function PUT(req: NextRequest, context: RouteContext) {
  Logger.info('Article', 'PUT', '更新文章');

  const authResult = await adminOrBotMiddleware(req);
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const { title, source, content, cover_image } = body;

    const article = dbOperations.article.findById(parseInt(id));
    if (!article) {
      Logger.warn('Article', 'PUT', '文章不存在', { articleId: id });
      return NextResponse.json(notFoundResponse('Article'));
    }

    const shouldRetranslate = title !== undefined || content !== undefined;
    const translatedArticle = shouldRetranslate
      ? await translateArticleToEnglish({
          title: title ?? article.title,
          content: content ?? article.content,
        })
      : null;

    const updated = dbOperations.article.update(parseInt(id), {
      title: translatedArticle ? translatedArticle.title : title,
      title_en: translatedArticle ? null : undefined,
      source,
      content: translatedArticle ? translatedArticle.content : content,
      content_en: translatedArticle ? null : undefined,
      cover_image,
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: '更新失败，请检查传入字段' }, { status: 500 });
    }

    const updatedArticle = dbOperations.article.findById(parseInt(id));
    Logger.info('Article', 'PUT', '更新成功', { articleId: id });
    return NextResponse.json(successResponse(updatedArticle, '文章更新成功'));
  } catch (error) {
    if (error instanceof TranslationRequestError) {
      Logger.error('Article', 'PUT', '翻译异常', error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    Logger.error('Article', 'PUT', '更新异常', { error });
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

/** 删除文章（仅 Bot 脚本或管理员可调用） */
export async function DELETE(req: NextRequest, context: RouteContext) {
  Logger.info('Article', 'DELETE', '删除文章');

  const authResult = await adminOrBotMiddleware(req);
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const { id } = await context.params;
    const article = dbOperations.article.findById(parseInt(id));

    if (!article) {
      Logger.warn('Article', 'DELETE', '文章不存在', { articleId: id });
      return NextResponse.json(notFoundResponse('Article'));
    }

    const deleted = dbOperations.article.delete(parseInt(id));

    if (!deleted) {
      return NextResponse.json({ success: false, error: '删除失败' }, { status: 500 });
    }

    Logger.info('Article', 'DELETE', '删除成功', { articleId: id });
    return NextResponse.json(successResponse(null, '文章删除成功'));
  } catch (error) {
    Logger.error('Article', 'DELETE', '删除异常', { error });
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
