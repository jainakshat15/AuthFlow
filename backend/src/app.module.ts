import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ProjectsModule } from './projects/projects.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { ActivityLogModule } from './activity-log/activity-log.module';
import { HealthModule } from './health/health.module';
import { LoggerModule } from './common/logger/logger.module';
import { User } from './entities/user.entity';
import { Project } from './entities/project.entity';
import { ProjectUser } from './entities/project-user.entity';
import { UserIdentity } from './entities/user-identity.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { ActivityLog } from './entities/activity-log.entity';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { ThrottlerBehindProxyGuard } from './common/guards/throttler-behind-proxy.guard';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RequestIdMiddleware, SecurityHeadersMiddleware } from './common/middleware';
import { RATE_LIMIT } from './common/constants';

@Module({
  imports: [
    // ============================================
    // Configuration
    // ============================================
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      cache: true,
    }),

    // ============================================
    // Database
    // ============================================
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const isProduction = configService.get('NODE_ENV') === 'production';
        
        return {
          type: 'postgres',
          host: configService.get('DB_HOST') || 'localhost',
          port: parseInt(configService.get('DB_PORT') || '5432', 10),
          username: configService.get('DB_USERNAME') || 'postgres',
          password: configService.get('DB_PASSWORD') || 'postgres',
          database: configService.get('DB_NAME') || 'authflow',
          entities: [User, Project, ProjectUser, UserIdentity, RefreshToken, ActivityLog],
          
          // Auto-sync schema in development only
          synchronize: !isProduction,
          
          // Logging configuration
          logging: configService.get('DB_LOGGING') === 'true' ? ['error', 'warn'] : false,
          
          // Connection pool settings
          extra: {
            // Maximum connections in pool
            max: parseInt(configService.get('DB_POOL_MAX') || '20', 10),
            // Connection timeout
            connectionTimeoutMillis: 10000,
            // Idle timeout
            idleTimeoutMillis: 30000,
          },
          
          // SSL for production
          ssl: isProduction ? { rejectUnauthorized: false } : false,
          
          // Auto-retry on connection loss
          retryAttempts: 3,
          retryDelay: 3000,
        };
      },
      inject: [ConfigService],
    }),

    // ============================================
    // Rate Limiting
    // ============================================
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: RATE_LIMIT.DEFAULT_TTL * 1000, // Convert to milliseconds
        limit: RATE_LIMIT.DEFAULT_LIMIT,
      },
    ]),

    // ============================================
    // Application Modules
    // ============================================
    LoggerModule,
    HealthModule,
    AuthModule,
    UsersModule,
    ProjectsModule,
    WebhooksModule,
    ActivityLogModule,
  ],
  providers: [
    // ============================================
    // Global Guards
    // ============================================
    
    // Rate limiting guard (applied first)
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
    
    // JWT authentication guard (applied second)
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },

    // ============================================
    // Global Filters
    // ============================================
    
    // Exception filter
    AllExceptionsFilter,
  ],
})
export class AppModule implements NestModule {
  /**
   * Configure middleware
   */
  configure(consumer: MiddlewareConsumer) {
    consumer
      // Apply middleware to all routes
      .apply(
        RequestIdMiddleware,
        SecurityHeadersMiddleware,
      )
      .forRoutes('*');
  }
}
