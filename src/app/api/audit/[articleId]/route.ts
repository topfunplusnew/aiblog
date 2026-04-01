import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, notFoundResponse, invalidParamsResponse } from '@/lib/response';

interface RouteContext {
  params: Promise<{ articleId: string }>;
}

/** 审核文章（仅管理员可调用）
 *  请求体：
 *    result      - 必填，审核结果：approved=通过 / rejected=拒绝
 *    comment     - 可选，审核备注
 *    category_id - 可选，审核时为文章标注所属分类
 */
export async function POST(req: NextRequest, context: RouteContext) {
  const authResult = await adminMiddleware(req);

  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const { articleId } = await context.params;
    const body = await req.json();
    const { result, comment, category_id } = body;

    if (!result || !['approved', 'rejected'].includes(result)) {
      return NextResponse.json(invalidParamsResponse('审核结果（result）必须为 approved 或 rejected'));
    }

    const article = dbOperations.article.findById(parseInt(articleId));
    if (!article) {
      return NextResponse.json(notFoundResponse('Article'));
    }

    // 更新文章审核状态
    dbOperations.article.updateStatus(parseInt(articleId), result);

    // 若管理员在审核时标注了分类，则同步更新文章的分类
    if (category_id) {
      dbOperations.article.update(parseInt(articleId), { category_id: parseInt(category_id) });
    }

    // 记录审核日志（包含本次标注的分类）
    const auditLog = dbOperations.audit.create(
      parseInt(articleId),
      authResult.userId,
      result,
      comment,
      category_id ? parseInt(category_id) : undefined
    );

    return NextResponse.json(successResponse(auditLog, '审核操作成功'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
