import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { ApiKeyGuard } from './guards/api-key.guard';
import { User } from '../entities/user.entity';
import { RefreshToken } from '../entities/refresh-token.entity';
import { Project } from '../entities/project.entity';
import { ProjectUser } from '../entities/project-user.entity';
import { ActivityLogModule } from '../activity-log/activity-log.module';
import { AUTH_CONSTANTS } from '../common/constants';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, RefreshToken, Project, ProjectUser]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const secret = configService.get<string>('JWT_SECRET');
        const expiresIn = configService.get<string>('JWT_EXPIRES_IN') || AUTH_CONSTANTS.DEFAULT_JWT_EXPIRES_IN;

        // Validate JWT secret in production
        if (configService.get('NODE_ENV') === 'production') {
          if (!secret || secret.length < 32) {
            throw new Error(
              'JWT_SECRET must be set and at least 32 characters in production',
            );
          }
        }

        return {
          secret: secret || 'your-secret-key-change-in-production',
          signOptions: {
            // Cast to any to avoid StringValue type strict checking
            // Valid values: '15m', '2h', '7d', etc.
            expiresIn: expiresIn as unknown as number,
            algorithm: 'HS256' as const,
          },
        };
      },
      inject: [ConfigService],
    }),
    ActivityLogModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, ApiKeyGuard],
  exports: [AuthService, JwtModule, ApiKeyGuard],
})
export class AuthModule {}
