import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { successResponse, notFoundResponse, invalidParamsResponse, categoryExistsResponse } from '@/lib/response';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const category = dbOperations.category.findById(parseInt(id));
    
    if (!category) {
      return NextResponse.json(notFoundResponse('Category'));
    }

    return NextResponse.json(successResponse(category));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const authResult = await adminMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const { name, description, sort_order } = body;

    const category = dbOperations.category.findById(parseInt(id));
    if (!category) {
      return NextResponse.json(notFoundResponse('Category'));
    }

    if (name && name !== category.name) {
      const existingCategory = dbOperations.category.getAll().find(c => c.name === name);
      if (existingCategory) {
        return NextResponse.json(categoryExistsResponse());
      }
    }

    const updated = dbOperations.category.update(parseInt(id), name, description, sort_order);
    if (!updated) {
      return NextResponse.json(invalidParamsResponse('No fields to update'));
    }

    const updatedCategory = dbOperations.category.findById(parseInt(id));
    return NextResponse.json(successResponse(updatedCategory, 'Category updated successfully'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const authResult = await adminMiddleware(req);
  
  if (authResult instanceof NextResponse) {
    return authResult;
  }

  try {
    const { id } = await context.params;
    const category = dbOperations.category.findById(parseInt(id));
    
    if (!category) {
      return NextResponse.json(notFoundResponse('Category'));
    }

    const deleted = dbOperations.category.delete(parseInt(id));
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Failed to delete category' }, { status: 500 });
    }

    return NextResponse.json(successResponse(null, 'Category deleted successfully'));
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
