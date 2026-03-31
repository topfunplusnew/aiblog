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
  data?: any;
  error?: any;
}

class Logger {
  private static logs: LogEntry[] = [];
  private static maxLogs = 100;

  static log(level: LogLevel, module: string, method: string, message: string, data?: any, error?: any) {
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

  static debug(module: string, method: string, message: string, data?: any) {
    this.log(LogLevel.DEBUG, module, method, message, data);
  }

  static info(module: string, method: string, message: string, data?: any) {
    this.log(LogLevel.INFO, module, method, message, data);
  }

  static warn(module: string, method: string, message: string, data?: any) {
    this.log(LogLevel.WARN, module, method, message, data);
  }

  static error(module: string, method: string, message: string, error?: any, data?: any) {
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
    const dataStr = entry.data ? JSON.stringify(entry.data, null, 2) : 'N/A';
    const errorStr = entry.error ? String(entry.error) : 'N/A';
    
    return `[${timestamp}] [${entry.level}] [${entry.module}] ${entry.method} - ${entry.message}
Data: ${dataStr}
Error: ${errorStr}`;
  }
}

export default Logger;
