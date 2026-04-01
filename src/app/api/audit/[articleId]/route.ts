import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, notFoundResponse, invalidParamsResponse } from '@/lib/response';

interface RouteContext {
  params: Promise<{ articleId: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
  const authResult = await adminMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const { articleId } = await context.params;
    const body = await req.json();
    const { result, comment } = body;

    if (!result || !['approved', 'rejected'].includes(result)) {
      return NextResponse.json(invalidParamsResponse('Result must be approved or rejected'));
    }

    const article = dbOperations.article.findById(parseInt(articleId));
    if (!article) {
      return NextResponse.json(notFoundResponse('Article'));
    }

    const publishTime = result === 'approved' ? new Date().toISOString() : undefined;
    dbOperations.article.updateStatus(parseInt(articleId), result, publishTime);

    const auditLog = dbOperations.audit.create(
      parseInt(articleId),
      authResult.userId,
      result,
      comment
    );

    return NextResponse.json(successResponse(auditLog, 'Article audited successfully'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
