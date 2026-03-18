import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { BullModule } from '@nestjs/bull';
import { APP_GUARD } from '@nestjs/core';

import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { DocumentsModule } from './documents/documents.module';
import { ChatModule } from './chat/chat.module';
import { VectorModule } from './vector/vector.module';
import { CommonModule } from './common/common.module';
import { HealthController } from './health.controller';

import databaseConfig from './config/database.config';
import aiConfig from './config/ai.config';
import vectorConfig from './config/vector.config';
import securityConfig from './config/security.config';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
  isGlobal: true,
  // Ahora buscará primero el específico, y si no lo encuentra, usará el .env normal
  envFilePath: [`.env.${process.env.NODE_ENV || 'development'}`, '.env'], 
  load: [databaseConfig, aiConfig, vectorConfig, securityConfig],
}),

    // Rate Limiting
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            ttl: config.get('security.rateLimitWindowMs', 60000),
            limit: config.get('security.rateLimitMaxRequests', 100),
          },
        ],
      }),
    }),

    // Queue System
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: {
          host: config.get('REDIS_HOST', 'localhost'),
          port: config.get('REDIS_PORT', 6379),
          password: config.get('REDIS_PASSWORD', undefined),
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
        },
      }),
    }),

    // Database
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('database.host', 'localhost'),
        port: config.get('database.port', 5432),
        username: config.get('database.username', 'postgres'),
        password: config.get('database.password', 'password'),
        database: config.get('database.database', 'rag_document_qa'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: config.get('NODE_ENV') !== 'production',
        logging: config.get('NODE_ENV') === 'development',
        ssl: config.get('database.ssl', false) ? {
          rejectUnauthorized: false,
        } : false,
      }),
    }),

    // Feature Modules
    CommonModule,
    AuthModule,
    UsersModule,
    DocumentsModule,
    ChatModule,
    VectorModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}