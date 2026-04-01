import { NextRequest, NextResponse } from 'next/server';
import { adminOrBotMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, notFoundResponse, invalidParamsResponse } from '@/lib/response';
import Logger, { LogLevel } from '@/lib/logger';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  Logger.info('Article', 'GET', '开始处理获取文章详情请求');
  
  try {
    const { id } = await context.params;
    Logger.debug('Article', 'GET', '解析文章ID', { id });

    const article = dbOperations.article.findById(parseInt(id));
    
    if (!article) {
      Logger.warn('Article', 'GET', '文章不存在', { articleId: id });
      return NextResponse.json(notFoundResponse('Article'));
    }

    Logger.debug('Article', 'GET', '找到文章', { articleId: id, title: article.title });
    const category = article.category_id ? dbOperations.category.findById(article.category_id) : null;
    const articleWithCategory = {
      ...article,
      category_name: category?.name || null
    };

    Logger.info('Article', 'GET', '获取文章详情成功', { articleId: id, title: article.title });
    return NextResponse.json(successResponse(articleWithCategory));
  } catch (error) {
    Logger.error('Article', 'GET', '获取文章详情异常', { error });
    return NextResponse.json({ success: false, error: 'Internal server error', details: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  Logger.info('Article', 'PUT', '开始处理更新文章请求');
  
  const authResult = await adminOrBotMiddleware(req);
  if (authResult instanceof NextResponse) {
    Logger.warn('Article', 'PUT', '认证失败', { reason: 'Token无效或权限不足' });
    return authResult;
  }

  Logger.debug('Article', 'PUT', '认证成功', { userId: authResult.userId, role: authResult.role });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const { title, subtitle, content, category_id, cover_image, reading_time } = body;

    Logger.debug('Article', 'PUT', '解析请求参数', { id, title, subtitle, hasContent: !!content });

    const article = dbOperations.article.findById(parseInt(id));
    
    if (!article) {
      Logger.warn('Article', 'PUT', '文章不存在', { articleId: id });
      return NextResponse.json(notFoundResponse('Article'));
    }

    Logger.debug('Article', 'PUT', '找到文章', { articleId: id, currentTitle: article.title });

    const updated = dbOperations.article.update(parseInt(id), {
      title,
      subtitle,
      content,
      category_id,
      cover_image,
      reading_time
    });

    if (!updated) {
      Logger.error('Article', 'PUT', '更新失败', { articleId: id });
      return NextResponse.json({ success: false, error: 'Failed to update article' }, { status: 500 });
    }

    const updatedArticle = dbOperations.article.findById(parseInt(id));
    Logger.info('Article', 'PUT', '更新成功', { articleId: id, title: updatedArticle?.title });
    return NextResponse.json(successResponse(updatedArticle, 'Article updated successfully'));
  } catch (error) {
    Logger.error('Article', 'PUT', '更新异常', { error });
    return NextResponse.json({ success: false, error: 'Internal server error', details: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  Logger.info('Article', 'DELETE', '开始处理删除文章请求');
  
  const authResult = await adminOrBotMiddleware(req);
  if (authResult instanceof NextResponse) {
    Logger.warn('Article', 'DELETE', '认证失败', { reason: 'Token无效或权限不足' });
    return authResult;
  }

  Logger.debug('Article', 'DELETE', '认证成功', { userId: authResult.userId, role: authResult.role });

  try {
    const { id } = await context.params;
    Logger.debug('Article', 'DELETE', '解析文章ID', { id });

    const article = dbOperations.article.findById(parseInt(id));
    
    if (!article) {
      Logger.warn('Article', 'DELETE', '文章不存在', { articleId: id });
      return NextResponse.json(notFoundResponse('Article'));
    }

    Logger.debug('Article', 'DELETE', '找到文章', { articleId: id, title: article.title });

    const deleted = dbOperations.article.delete(parseInt(id));
    
    if (!deleted) {
      Logger.error('Article', 'DELETE', '删除失败', { articleId: id });
      return NextResponse.json({ success: false, error: 'Failed to delete article' }, { status: 500 });
    }

    Logger.info('Article', 'DELETE', '删除成功', { articleId: id, title: article.title });
    return NextResponse.json(successResponse(null, 'Article deleted successfully'));
  } catch (error) {
    Logger.error('Article', 'DELETE', '删除异常', { error });
    return NextResponse.json({ success: false, error: 'Internal server error', details: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
