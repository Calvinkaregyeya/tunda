import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { initializeTransactionalContext } from 'typeorm-transactional';
import { AppModule } from './app.module';

async function bootstrap() {
  // Must run before Nest creates any repository: it lets @Transactional()
  // share one transaction across every repository a method touches.
  initializeTransactionalContext();

  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const docs = new DocumentBuilder()
    .setTitle('Tunda API')
    .setDescription('A small retail ERP: shops, stock, procurement, sales and a ledger.')
    .addApiKey({ type: 'apiKey', name: 'x-shop', in: 'header' }, 'x-shop')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, docs));

  await app.listen(Number(process.env.PORT ?? 3000));
}

void bootstrap();
