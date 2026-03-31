import { NextRequest, NextResponse } from 'next/server';
import { dbOperations } from '@/lib/db';
import { generateToken } from '@/lib/jwt';
import { successResponse, invalidCredentialsResponse, invalidParamsResponse } from '@/lib/response';
import Logger, { LogLevel } from '@/lib/logger';

export async function POST(req: NextRequest) {
  Logger.info('Auth', 'login', '开始处理用户登录请求');
  
  try {
    const body = await req.json();
    const { username, password } = body;

    Logger.debug('Auth', 'login', '请求参数', { username });

    if (!username || !password) {
      Logger.warn('Auth', 'login', '参数验证失败：缺少用户名或密码');
      return NextResponse.json(invalidParamsResponse('Username and password are required'));
    }

    Logger.debug('Auth', 'login', '查找用户', { username });
    const user = dbOperations.user.findByUsername(username);
    
    if (!user) {
      Logger.warn('Auth', 'login', '用户不存在', { username });
      return NextResponse.json(invalidCredentialsResponse());
    }

    Logger.debug('Auth', 'login', '验证密码', { userId: user.id });
    const isValid = dbOperations.user.verifyPassword(password, user.password);
    if (!isValid) {
      Logger.warn('Auth', 'login', '密码验证失败', { userId: user.id });
      return NextResponse.json(invalidCredentialsResponse());
    }

    const { password: _, ...userWithoutPassword } = user;
    const token = generateToken({ userId: user.id, role: user.role as 'user' | 'admin', type: 'user' });

    Logger.info('Auth', 'login', '登录成功', { userId: user.id, username });
    return NextResponse.json(successResponse({ token, user: userWithoutPassword }, 'Login successful'));
  } catch (error) {
    Logger.error('Auth', 'login', '登录失败', { error });
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
