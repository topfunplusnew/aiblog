export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR'
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  module: string;
  method: string;
  message: string;
  data?: unknown;
  error?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function serializeError(error: Error, seen: WeakSet<object>, depth: number): Record<string, unknown> {
  const serialized: Record<string, unknown> = {
    name: error.name,
    message: error.message,
  };

  if (error.stack) {
    serialized.stack = error.stack;
  }

  for (const key of ['code', 'errno', 'syscall', 'address', 'port', 'status', 'type']) {
    const value = Reflect.get(error, key);
    if (value !== undefined) {
      serialized[key] = serializeValue(value, seen, depth + 1);
    }
  }

  if ('cause' in error && error.cause !== undefined) {
    serialized.cause = serializeValue(error.cause, seen, depth + 1);
  }

  for (const [key, value] of Object.entries(error)) {
    if (!(key in serialized)) {
      serialized[key] = serializeValue(value, seen, depth + 1);
    }
  }

  return serialized;
}

function serializeValue(value: unknown, seen = new WeakSet<object>(), depth = 0): unknown {
  if (value === undefined || value === null) {
    return value;
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'symbol') {
    return value.toString();
  }

  if (typeof value === 'function') {
    return `[Function ${value.name || 'anonymous'}]`;
  }

  if (value instanceof Error) {
    return serializeError(value, seen, depth);
  }

  if (depth >= 6) {
    return '[MaxDepthReached]';
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeValue(item, seen, depth + 1));
  }

  if (!isRecord(value)) {
    return String(value);
  }

  if (seen.has(value)) {
    return '[Circular]';
  }

  seen.add(value);

  const serialized: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    serialized[key] = serializeValue(entry, seen, depth + 1);
  }

  return serialized;
}

function formatSection(value: unknown): string {
  if (value === undefined) {
    return 'N/A';
  }

  try {
    return JSON.stringify(serializeValue(value), null, 2);
  } catch (error) {
    return JSON.stringify({
      serializationError: error instanceof Error ? error.message : String(error),
    }, null, 2);
  }
}

class Logger {
  private static logs: LogEntry[] = [];
  private static maxLogs = 100;

  static log(level: LogLevel, module: string, method: string, message: string, data?: unknown, error?: unknown) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      module,
      method,
      message,
      data,
      error
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    const logMessage = this.formatLog(entry);

    switch (level) {
      case LogLevel.ERROR:
        console.error(logMessage);
        break;
      case LogLevel.WARN:
        console.warn(logMessage);
        break;
      case LogLevel.INFO:
        console.log(logMessage);
        break;
      case LogLevel.DEBUG:
        console.debug(logMessage);
        break;
    }
  }

  static debug(module: string, method: string, message: string, data?: unknown) {
    this.log(LogLevel.DEBUG, module, method, message, data);
  }

  static info(module: string, method: string, message: string, data?: unknown) {
    this.log(LogLevel.INFO, module, method, message, data);
  }

  static warn(module: string, method: string, message: string, data?: unknown) {
    this.log(LogLevel.WARN, module, method, message, data);
  }

  static error(module: string, method: string, message: string, error?: unknown, data?: unknown) {
    this.log(LogLevel.ERROR, module, method, message, data, error);
  }

  static getLogs(): LogEntry[] {
    return [...this.logs];
  }

  static clearLogs() {
    this.logs = [];
  }

  private static formatLog(entry: LogEntry): string {
    const timestamp = new Date(entry.timestamp).toLocaleString('zh-CN');
    const dataStr = formatSection(entry.data);
    const errorStr = formatSection(entry.error);

    return `[${timestamp}] [${entry.level}] [${entry.module}] ${entry.method} - ${entry.message}
Data: ${dataStr}
Error: ${errorStr}`;
  }
}

export default Logger;
