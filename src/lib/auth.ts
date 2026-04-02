import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, TokenPayload } from './jwt';
import { unauthorizedResponse, forbiddenResponse, botTokenInvalidResponse } from './response';
import { dbOperations } from './db';

export interface AuthenticatedRequest extends NextRequest {
  user?: TokenPayload;
}

export const authMiddleware = async (
  req: NextRequest,
  requiredRoles?: ('user' | 'admin' | 'bot')[]
): Promise<NextResponse | TokenPayload> => {
  const authHeader = req.headers.get('authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return NextResponse.json(unauthorizedResponse(), { status: 401 });
  }

  const token = authHeader.substring(7);
  
  try {
    const payload = verifyToken(token);

    if (payload.role === 'bot' || payload.type === 'bot') {
      const activeBotToken = dbOperations.bot.findByToken(token);
      if (!activeBotToken) {
        return NextResponse.json(botTokenInvalidResponse(), { status: 401 });
      }

      if (payload.botName && activeBotToken.bot_name !== payload.botName) {
        return NextResponse.json(botTokenInvalidResponse(), { status: 401 });
      }
    }
    
    if (requiredRoles && !requiredRoles.includes(payload.role)) {
      return NextResponse.json(forbiddenResponse(), { status: 403 });
    }
    
    return payload as TokenPayload;
  } catch (error) {
    return NextResponse.json(unauthorizedResponse(), { status: 401 });
  }
};

export const adminMiddleware = async (req: NextRequest): Promise<NextResponse | TokenPayload> => {
  return authMiddleware(req, ['admin']);
};

export const botMiddleware = async (req: NextRequest): Promise<NextResponse | TokenPayload> => {
  return authMiddleware(req, ['bot']);
};

export const adminOrBotMiddleware = async (req: NextRequest): Promise<NextResponse | TokenPayload> => {
  return authMiddleware(req, ['admin', 'bot']);
};
