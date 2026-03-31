import { NextRequest, NextResponse } from 'next/server';
import { dbOperations, User } from '@/lib/db';
import { successResponse, userExistsResponse, invalidParamsResponse } from '@/lib/response';
import Logger, { LogLevel } from '@/lib/logger';

export async function POST(req: NextRequest) {
  Logger.info('Auth', 'register', '开始处理用户注册请求');
  
  try {
    const body = await req.json();
    const { username, email, password } = body;

    Logger.debug('Auth', 'register', '请求参数', { username, email, hasPassword: !!password });

    if (!username || !email || !password) {
      Logger.warn('Auth', 'register', '参数验证失败：缺少必要参数');
      return NextResponse.json(invalidParamsResponse('Username, email and password are required'));
    }

    Logger.debug('Auth', 'register', '检查用户名是否已存在', { username });
    const existingUser = dbOperations.user.findByUsername(username);
    if (existingUser) {
      Logger.warn('Auth', 'register', '用户名已存在', { username });
      return NextResponse.json(userExistsResponse());
    }

    Logger.debug('Auth', 'register', '检查邮箱是否已存在', { email });
    const existingEmail = dbOperations.user.findByEmail(email);
    if (existingEmail) {
      Logger.warn('Auth', 'register', '邮箱已存在', { email });
      return NextResponse.json(userExistsResponse());
    }

    Logger.info('Auth', 'register', '创建新用户', { username, email });
    const newUser = dbOperations.user.create(username, email, password, 'user');
    
    const { password: _, ...userWithoutPassword } = newUser;
    Logger.info('Auth', 'register', '用户注册成功', { userId: userWithoutPassword.id, username });
    return NextResponse.json(successResponse(userWithoutPassword, 'User registered successfully'));
  } catch (error) {
    Logger.error('Auth', 'register', '用户注册失败', { error });
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
