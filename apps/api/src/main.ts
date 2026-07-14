import 'reflect-metadata';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { API_GLOBAL_PREFIX, API_VERSION, APP_NAME, type ServerEnv } from '@persona/config';
import { AppModule } from './app.module';

/**
 * Composition root. Wires global concerns (logging, security headers, prefix,
 * versioning, validation, CORS, OpenAPI) and starts the HTTP server. The global
 * exception filter and throttler guard are registered in AppModule (via DI).
 * Business logic lives in feature modules, never here.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Route all framework logs through pino (structured, correlation-aware).
  app.useLogger(app.get(Logger));

  app.use(helmet());
  app.setGlobalPrefix(API_GLOBAL_PREFIX);
  // URI versioning → /api/v1/… ; version-neutral routes (health) stay at /api/… .
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );
  app.enableCors();
  app.enableShutdownHooks();

  // OpenAPI (docs/0009-api.md) served at /api/docs.
  const swaggerConfig = new DocumentBuilder()
    .setTitle(`${APP_NAME} API`)
    .setDescription('Hybrid API — POST /agent for reasoning, REST for CRUD (docs/0009-api.md).')
    .setVersion(API_VERSION)
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${API_GLOBAL_PREFIX}/docs`, app, document);

  const config = app.get<ConfigService<ServerEnv, true>>(ConfigService);
  const port = config.get('API_PORT', { infer: true });
  const host = config.get('API_HOST', { infer: true });

  await app.listen(port, host);
  app
    .get(Logger)
    .log(`${APP_NAME} API listening on http://${host}:${port}/${API_GLOBAL_PREFIX}`, 'Bootstrap');
}

void bootstrap();
