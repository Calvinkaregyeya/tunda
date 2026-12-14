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
  // On SIGTERM (docker stop), let events still in flight reach their
  // subscribers before the database connection closes.
  app.enableShutdownHooks();

  const docs = new DocumentBuilder()
    .setTitle('Tunda API')
    .setDescription('A small retail ERP: shops, stock, procurement, sales and a ledger.')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'x-shop', in: 'header' }, 'x-shop')
    // Every route needs the bearer token; shop routes add x-shop on top.
    .addSecurityRequirements('bearer')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, docs), {
    swaggerOptions: { persistAuthorization: true },
  });

  await app.listen(Number(process.env.PORT ?? 3000));
}

void bootstrap();
