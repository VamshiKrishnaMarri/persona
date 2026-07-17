import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { WardrobeModule } from '../wardrobe/wardrobe.module';
import { AttributeExtractor } from './vision/attribute-extractor';
import { AttributeNormalizer } from './vision/attribute-normalizer';
import { GarmentAnalysisController } from './vision/garment-analysis.controller';
import { GarmentAnalysisService } from './vision/garment-analysis.service';
import { GarmentDetector } from './vision/garment-detector';
import { ImageQualityGate } from './vision/image-quality.gate';

/**
 * Persona Core — the orchestration engine (NOT an AI model). Its first concrete
 * responsibility is the garment-analysis pipeline (ADR 0011): it composes the
 * AI Gateway (`vision`) with the Wardrobe + Media services to turn a photo into
 * reviewed suggestions. It owns no table and depends only on interfaces + those
 * services (ADR 0004). `AI_GATEWAY` and `JOB_QUEUE` are global infra bindings.
 */
@Module({
  imports: [MediaModule, WardrobeModule],
  controllers: [GarmentAnalysisController],
  providers: [
    GarmentAnalysisService,
    ImageQualityGate,
    GarmentDetector,
    AttributeExtractor,
    AttributeNormalizer,
  ],
})
export class PersonaCoreModule {}
