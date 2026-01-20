import { Injectable, LoggerService as NestLoggerService, Scope } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Log levels in order of severity
 */
export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug',
  VERBOSE = 'verbose',
}

/**
 * Structured log entry
 */
interface LogEntry {
  timestamp: string;
  level: LogLevel;
  context?: string;
  message: string;
  data?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  requestId?: string;
  userId?: string;
  duration?: number;
}

/**
 * Custom logger service for structured logging
 * Implements NestJS LoggerService interface
 */
@Injectable({ scope: Scope.TRANSIENT })
export class LoggerService implements NestLoggerService {
  private context?: string;
  private readonly isProduction: boolean;
  private readonly logLevel: LogLevel;

  constructor(configService: ConfigService) {
    this.isProduction = configService.get('NODE_ENV') === 'production';
    this.logLevel = this.parseLogLevel(configService.get('LOG_LEVEL') || 'info');
  }

  /**
   * Set the context for this logger instance
   */
  setContext(context: string): void {
    this.context = context;
  }

  /**
   * Log an error message
   */
  error(message: string, trace?: string, context?: string): void;
  error(message: string, error?: Error | unknown, context?: string): void;
  error(
    message: string,
    traceOrError?: string | Error | unknown,
    context?: string,
  ): void {
    if (!this.shouldLog(LogLevel.ERROR)) return;

    const logEntry = this.createLogEntry(LogLevel.ERROR, message, context);

    if (traceOrError instanceof Error) {
      logEntry.error = {
        name: traceOrError.name,
        message: traceOrError.message,
        stack: traceOrError.stack,
      };
    } else if (typeof traceOrError === 'string') {
      logEntry.error = {
        name: 'Error',
        message: traceOrError,
        stack: traceOrError,
      };
    } else if (traceOrError && typeof traceOrError === 'object') {
      const err = traceOrError as Record<string, unknown>;
      logEntry.error = {
        name: (err.name as string) || 'Error',
        message: (err.message as string) || 'Unknown error',
        stack: err.stack as string,
      };
    }

    this.output(logEntry);
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: string): void;
  warn(message: string, data?: Record<string, unknown>, context?: string): void;
  warn(
    message: string,
    dataOrContext?: string | Record<string, unknown>,
    context?: string,
  ): void {
    if (!this.shouldLog(LogLevel.WARN)) return;

    const logEntry = this.createLogEntry(
      LogLevel.WARN,
      message,
      typeof dataOrContext === 'string' ? dataOrContext : context,
    );

    if (typeof dataOrContext === 'object') {
      logEntry.data = dataOrContext;
    }

    this.output(logEntry);
  }

  /**
   * Log an info message
   */
  log(message: string, context?: string): void;
  log(message: string, data?: Record<string, unknown>, context?: string): void;
  log(
    message: string,
    dataOrContext?: string | Record<string, unknown>,
    context?: string,
  ): void {
    if (!this.shouldLog(LogLevel.INFO)) return;

    const logEntry = this.createLogEntry(
      LogLevel.INFO,
      message,
      typeof dataOrContext === 'string' ? dataOrContext : context,
    );

    if (typeof dataOrContext === 'object') {
      logEntry.data = dataOrContext;
    }

    this.output(logEntry);
  }

  /**
   * Log a debug message
   */
  debug(message: string, context?: string): void;
  debug(message: string, data?: Record<string, unknown>, context?: string): void;
  debug(
    message: string,
    dataOrContext?: string | Record<string, unknown>,
    context?: string,
  ): void {
    if (!this.shouldLog(LogLevel.DEBUG)) return;

    const logEntry = this.createLogEntry(
      LogLevel.DEBUG,
      message,
      typeof dataOrContext === 'string' ? dataOrContext : context,
    );

    if (typeof dataOrContext === 'object') {
      logEntry.data = dataOrContext;
    }

    this.output(logEntry);
  }

  /**
   * Log a verbose message
   */
  verbose(message: string, context?: string): void;
  verbose(message: string, data?: Record<string, unknown>, context?: string): void;
  verbose(
    message: string,
    dataOrContext?: string | Record<string, unknown>,
    context?: string,
  ): void {
    if (!this.shouldLog(LogLevel.VERBOSE)) return;

    const logEntry = this.createLogEntry(
      LogLevel.VERBOSE,
      message,
      typeof dataOrContext === 'string' ? dataOrContext : context,
    );

    if (typeof dataOrContext === 'object') {
      logEntry.data = dataOrContext;
    }

    this.output(logEntry);
  }

  /**
   * Log with additional metadata
   */
  logWithMeta(
    level: LogLevel,
    message: string,
    meta: {
      context?: string;
      data?: Record<string, unknown>;
      requestId?: string;
      userId?: string;
      duration?: number;
    },
  ): void {
    if (!this.shouldLog(level)) return;

    const logEntry = this.createLogEntry(level, message, meta.context);
    logEntry.data = meta.data;
    logEntry.requestId = meta.requestId;
    logEntry.userId = meta.userId;
    logEntry.duration = meta.duration;

    this.output(logEntry);
  }

  /**
   * Log HTTP request
   */
  logRequest(
    method: string,
    path: string,
    statusCode: number,
    duration: number,
    meta?: {
      requestId?: string;
      userId?: string;
      userAgent?: string;
      ip?: string;
    },
  ): void {
    const level = statusCode >= 500 ? LogLevel.ERROR : statusCode >= 400 ? LogLevel.WARN : LogLevel.INFO;

    this.logWithMeta(level, `${method} ${path} ${statusCode}`, {
      context: 'HTTP',
      duration,
      requestId: meta?.requestId,
      userId: meta?.userId,
      data: {
        method,
        path,
        statusCode,
        userAgent: meta?.userAgent,
        ip: meta?.ip,
      },
    });
  }

  /**
   * Log security event
   */
  logSecurityEvent(
    event: string,
    details: Record<string, unknown>,
    meta?: { userId?: string; ip?: string },
  ): void {
    this.logWithMeta(LogLevel.WARN, `Security event: ${event}`, {
      context: 'Security',
      userId: meta?.userId,
      data: {
        event,
        ...details,
        ip: meta?.ip,
      },
    });
  }

  /**
   * Create a structured log entry
   */
  private createLogEntry(level: LogLevel, message: string, context?: string): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level,
      context: context || this.context,
      message,
    };
  }

  /**
   * Output the log entry
   */
  private output(entry: LogEntry): void {
    if (this.isProduction) {
      // In production, output as JSON for log aggregation
      console.log(JSON.stringify(entry));
    } else {
      // In development, output human-readable format
      this.outputPretty(entry);
    }
  }

  /**
   * Output pretty-formatted log for development
   */
  private outputPretty(entry: LogEntry): void {
    const colors = {
      [LogLevel.ERROR]: '\x1b[31m', // Red
      [LogLevel.WARN]: '\x1b[33m',  // Yellow
      [LogLevel.INFO]: '\x1b[32m',  // Green
      [LogLevel.DEBUG]: '\x1b[36m', // Cyan
      [LogLevel.VERBOSE]: '\x1b[35m', // Magenta
    };
    const reset = '\x1b[0m';
    const dim = '\x1b[2m';

    const color = colors[entry.level] || '';
    const levelPadded = entry.level.toUpperCase().padEnd(7);
    const contextStr = entry.context ? `[${entry.context}]` : '';
    const timestamp = entry.timestamp.replace('T', ' ').replace('Z', '');

    let output = `${dim}${timestamp}${reset} ${color}${levelPadded}${reset} ${contextStr} ${entry.message}`;

    if (entry.duration !== undefined) {
      output += ` ${dim}(${entry.duration}ms)${reset}`;
    }

    if (entry.requestId) {
      output += ` ${dim}[${entry.requestId}]${reset}`;
    }

    console.log(output);

    if (entry.data && Object.keys(entry.data).length > 0) {
      console.log(`${dim}  Data:${reset}`, JSON.stringify(entry.data, null, 2));
    }

    if (entry.error) {
      console.log(`${colors[LogLevel.ERROR]}  Error: ${entry.error.name}: ${entry.error.message}${reset}`);
      if (entry.error.stack) {
        console.log(`${dim}${entry.error.stack}${reset}`);
      }
    }
  }

  /**
   * Check if we should log at this level
   */
  private shouldLog(level: LogLevel): boolean {
    const levels = [LogLevel.ERROR, LogLevel.WARN, LogLevel.INFO, LogLevel.DEBUG, LogLevel.VERBOSE];
    const currentLevelIndex = levels.indexOf(this.logLevel);
    const messageLevelIndex = levels.indexOf(level);
    return messageLevelIndex <= currentLevelIndex;
  }

  /**
   * Parse log level from string
   */
  private parseLogLevel(level: string): LogLevel {
    const normalized = level.toLowerCase();
    if (Object.values(LogLevel).includes(normalized as LogLevel)) {
      return normalized as LogLevel;
    }
    return LogLevel.INFO;
  }
}
