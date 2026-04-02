import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, notFoundResponse } from '@/lib/response';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authResult = await authMiddleware(req, ['user', 'admin']);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  const user = dbOperations.user.findById(authResult.userId);
  if (!user) {
    return NextResponse.json(notFoundResponse('User'));
  }

  const { password: _, ...userWithoutPassword } = user;
  return NextResponse.json(successResponse(userWithoutPassword));
}
