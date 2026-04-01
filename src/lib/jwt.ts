import jwt, { Secret, SignOptions } from 'jsonwebtoken';

const JWT_SECRET: Secret = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

export interface TokenPayload {
  userId: number;
  role: 'user' | 'admin' | 'bot';
  type: 'user' | 'bot';
  botName?: string;
}

export const generateToken = (payload: TokenPayload, expiresIn: string = '24h'): string => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return jwt.sign(payload, JWT_SECRET, { expiresIn } as any);
};

export const generateBotToken = (botName: string): string => {
  const payload: TokenPayload = {
    userId: 0,
    role: 'bot' as const,
    type: 'bot' as const,
    botName
  };
  return jwt.sign(payload, JWT_SECRET);
};

export const verifyToken = (token: string): TokenPayload => {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (error) {
    throw new Error('Invalid token');
  }
};
