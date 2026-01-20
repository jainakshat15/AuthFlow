import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggerService } from './common/logger/logger.service';
import { SECURITY_HEADERS } from './common/constants';

async function bootstrap() {
  // Create the application
  const app = await NestFactory.create(AppModule, {
    // Buffer logs during startup
    bufferLogs: true,
  });

  // Get services
  const configService = app.get(ConfigService);
  // LoggerService is transient-scoped, so use resolve() instead of get()
  const logger = await app.resolve(LoggerService);
  logger.setContext('Bootstrap');

  const isProduction = configService.get('NODE_ENV') === 'production';
  const port = configService.get('PORT') || 3001;

  // ============================================
  // Security Middleware
  // ============================================

  // Helmet for security headers
  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? undefined : false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Cookie parser for HttpOnly cookies
  app.use(cookieParser());

  // ============================================
  // CORS Configuration
  // ============================================

  const allowedOrigins = configService.get<string>('ALLOWED_ORIGINS')?.split(',') || [
    'http://localhost:3000',
  ];

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Allow requests with no origin (mobile apps, Postman, etc.)
      if (!origin) {
        return callback(null, true);
      }

      // Check if origin is allowed
      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }

      // Check for wildcard subdomain matching
      const isAllowed = allowedOrigins.some((allowed) => {
        if (allowed.startsWith('*.')) {
          const domain = allowed.slice(2);
          return origin.endsWith(domain);
        }
        return false;
      });

      if (isAllowed) {
        return callback(null, true);
      }

      logger.warn('CORS blocked request', { origin });
      return callback(new Error('Not allowed by CORS'), false);
    },
    credentials: true,
    methods: SECURITY_HEADERS.ALLOWED_METHODS,
    allowedHeaders: SECURITY_HEADERS.ALLOWED_HEADERS,
    exposedHeaders: SECURITY_HEADERS.EXPOSED_HEADERS,
    maxAge: 86400, // 24 hours
  });

  // ============================================
  // Global Pipes
  // ============================================

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip unknown properties
      forbidNonWhitelisted: true, // Throw on unknown properties
      transform: true, // Auto-transform to DTO types
      transformOptions: {
        enableImplicitConversion: false, // Don't auto-convert types
      },
      disableErrorMessages: isProduction, // Hide detailed errors in production
      stopAtFirstError: false, // Return all validation errors
    }),
  );

  // ============================================
  // Global Exception Filter
  // ============================================

  const exceptionFilter = app.get(AllExceptionsFilter);
  app.useGlobalFilters(exceptionFilter);

  // ============================================
  // Trust Proxy (for X-Forwarded-* headers)
  // ============================================

  if (isProduction) {
    // Trust first proxy (for rate limiting and IP extraction)
    const expressApp = app.getHttpAdapter().getInstance();
    expressApp.set('trust proxy', 1);
  }

  // ============================================
  // Graceful Shutdown
  // ============================================

  app.enableShutdownHooks();

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception', error);
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Rejection', reason as Error);
  });

  // ============================================
  // Start Server
  // ============================================

  await app.listen(port);

  logger.log(`Server running on http://localhost:${port}`, {
    environment: isProduction ? 'production' : 'development',
    port,
  });

  if (!isProduction) {
    logger.log('API Documentation available at http://localhost:' + port + '/api');
  }
}

bootstrap().catch((error) => {
  console.error('Failed to start application:', error);
  process.exit(1);
});
