import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, invalidParamsResponse, categoryExistsResponse } from '@/lib/response';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const categories = dbOperations.category.getAll();
    return NextResponse.json(successResponse(categories));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authResult = await adminMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const body = await req.json();
    const { name, description, sort_order } = body;

    if (!name) {
      return NextResponse.json(invalidParamsResponse('Name is required'));
    }

    const existingCategory = dbOperations.category.getAll().find(c => c.name === name);
    if (existingCategory) {
      return NextResponse.json(categoryExistsResponse());
    }

    const category = dbOperations.category.create(name, description, sort_order);
    return NextResponse.json(successResponse(category, 'Category created successfully'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
