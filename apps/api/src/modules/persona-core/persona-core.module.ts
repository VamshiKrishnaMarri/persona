import { Module } from '@nestjs/common';

/**
 * Persona Core — the orchestration engine (NOT an AI model).
 *
 * Boundary: builds context, selects services, calls the AI Gateway, ranks
 * results, generates explanations, returns the final render-ready response for
 * `POST /agent`. Depends only on interfaces, never concrete implementations.
 * Status: seam only (M0). See docs/0003-architecture.md, docs/0007-ai.md.
 */
@Module({})
export class PersonaCoreModule {}
