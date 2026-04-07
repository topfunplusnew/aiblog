import Logger from '@/lib/logger';
import { runStartupTranslationProbe } from '@/lib/translate';

export const runtime = 'nodejs';

export async function register() {
  Logger.info('AppStartup', 'register', 'Application startup instrumentation registered');
  await runStartupTranslationProbe();
}
