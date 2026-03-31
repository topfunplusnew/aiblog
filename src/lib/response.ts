export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  code?: string;
}

export const successResponse = <T>(data: T, message?: string): ApiResponse<T> => ({
  success: true,
  data,
  message
});

export const errorResponse = (error: string, code?: string): ApiResponse => ({
  success: false,
  error,
  code
});

export const notFoundResponse = (resource: string): ApiResponse => ({
  success: false,
  error: `${resource} not found`,
  code: 'NOT_FOUND'
});

export const unauthorizedResponse = (): ApiResponse => ({
  success: false,
  error: 'Unauthorized',
  code: 'UNAUTHORIZED'
});

export const forbiddenResponse = (): ApiResponse => ({
  success: false,
  error: 'Forbidden',
  code: 'FORBIDDEN'
});

export const invalidParamsResponse = (message: string = 'Invalid parameters'): ApiResponse => ({
  success: false,
  error: message,
  code: 'INVALID_PARAMS'
});

export const userExistsResponse = (): ApiResponse => ({
  success: false,
  error: 'User already exists',
  code: 'USER_EXISTS'
});

export const invalidCredentialsResponse = (): ApiResponse => ({
  success: false,
  error: 'Invalid username or password',
  code: 'INVALID_CREDENTIALS'
});

export const categoryExistsResponse = (): ApiResponse => ({
  success: false,
  error: 'Category already exists',
  code: 'CATEGORY_EXISTS'
});

export const botTokenInvalidResponse = (): ApiResponse => ({
  success: false,
  error: 'Invalid bot token',
  code: 'BOT_TOKEN_INVALID'
});
