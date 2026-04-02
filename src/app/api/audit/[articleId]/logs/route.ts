import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, notFoundResponse } from '@/lib/response';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ articleId: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const authResult = await adminMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const { articleId } = await context.params;
    const article = dbOperations.article.findById(parseInt(articleId));
    
    if (!article) {
      return NextResponse.json(notFoundResponse('Article'));
    }

    const logs = dbOperations.audit.getByArticleId(parseInt(articleId));
    return NextResponse.json(successResponse(logs));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
