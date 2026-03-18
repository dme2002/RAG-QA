import { Module, Global } from '@nestjs/common';
import { LoggerService } from './services/logger.service';
import { CacheService } from './services/cache.service';

@Global()
@Module({
  providers: [LoggerService, CacheService],
  exports: [LoggerService, CacheService],
})
export class CommonModule {}