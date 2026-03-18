import { Injectable, Logger } from '@nestjs/common';

interface LogContext {
  userId?: string;
  action: string;
  metadata?: Record<string, any>;
}

@Injectable()
export class LoggerService {
  private readonly logger = new Logger('App');

  log(message: string, context?: LogContext) {
    this.logger.log({
      message,
      ...context,
      timestamp: new Date().toISOString(),
    });
  }

  error(message: string, error: any, context?: LogContext) {
    this.logger.error({
      message,
      error: error?.message || error,
      stack: error?.stack,
      ...context,
      timestamp: new Date().toISOString(),
    });
  }

  warn(message: string, context?: LogContext) {
    this.logger.warn({
      message,
      ...context,
      timestamp: new Date().toISOString(),
    });
  }

  debug(message: string, context?: LogContext) {
    this.logger.debug({
      message,
      ...context,
      timestamp: new Date().toISOString(),
    });
  }

  audit(action: string, userId: string, metadata?: Record<string, any>) {
    this.logger.log({
      type: 'AUDIT',
      action,
      userId,
      metadata,
      timestamp: new Date().toISOString(),
    });
  }
}