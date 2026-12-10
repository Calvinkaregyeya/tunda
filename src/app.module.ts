import { Module } from '@nestjs/common';
import { HealthModule } from './web/health/health.module';

@Module({ imports: [HealthModule] })
export class AppModule {}
