import { NextRequest, NextResponse } from 'next/server';
import { adminMiddleware } from '@/lib/auth';
import { dbOperations } from '@/lib/db';
import { generateBotToken } from '@/lib/jwt';
import { successResponse, invalidParamsResponse } from '@/lib/response';
import Logger, { LogLevel } from '@/lib/logger';

export async function POST(req: NextRequest) {
	Logger.info('BotToken', 'create', '开始处理Bot Token请求');

	const authResult = await adminMiddleware(req);

	if (authResult instanceof NextResponse) {
		Logger.warn('BotToken', 'create', '认证失败', {
			reason: '管理员Token无效',
		});
		return authResult;
	}

	try {
		const body = await req.json();
		const { bot_name } = body;

		Logger.debug('BotToken', 'create', '请求参数', { bot_name });

		if (!bot_name) {
			Logger.warn('BotToken', 'create', '参数验证失败：缺少bot_name');
			return NextResponse.json(
				invalidParamsResponse('Bot name is required'),
			);
		}

		Logger.debug('BotToken', 'create', '检查Bot名称是否已存在', {
			bot_name,
		});
		const existingBot = dbOperations.bot.findByBotName(bot_name);
		if (existingBot) {
			Logger.info('BotToken', 'create', '更新现有Bot Token', {
				bot_name,
				existingBotId: existingBot.id,
				currentToken: existingBot.token,
			});
			const newToken = generateBotToken(bot_name);
			const updated = dbOperations.bot.updateToken(bot_name, newToken);
			if (updated) {
				Logger.info('BotToken', 'create', 'Bot Token更新成功', {
					bot_name,
					newTokenLength: newToken.length,
				});
			} else {
				Logger.warn('BotToken', 'create', 'Bot Token更新失败', {
					bot_name,
				});
			}
		} else {
			Logger.info('BotToken', 'create', '创建新Bot Token', { bot_name });
			const newToken = generateBotToken(bot_name);
			const createdBot = dbOperations.bot.create(bot_name, newToken);
			Logger.info('BotToken', 'create', 'Bot Token创建成功', {
				bot_name,
				botId: createdBot.id,
				tokenLength: newToken.length,
			});
		}

		const botToken = dbOperations.bot.findByBotName(bot_name);
		if (!botToken) {
			Logger.error(
				'BotToken',
				'create',
				'Bot Token创建失败：无法查询创建的Token',
			);
			return NextResponse.json(
				{ success: false, error: 'Failed to create bot token' },
				{ status: 500 },
			);
		}

		Logger.info('BotToken', 'create', 'Bot Token生成成功', {
			bot_name,
			tokenLength: botToken.token.length,
		});
		return NextResponse.json(
			successResponse(
				{
					bot_token: botToken.token,
					bot_name,
					expires: 'never',
				},
				'Bot token generated successfully',
			),
		);
	} catch (error) {
		Logger.error('BotToken', 'create', 'Bot Token生成失败', { error });
		return NextResponse.json(
			{
				success: false,
				error: 'Internal server error',
				details: error instanceof Error ? error.message : String(error),
			},
			{ status: 500 },
		);
	}
}
