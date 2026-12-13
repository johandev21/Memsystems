import { Module } from '@nestjs/common';
import { NotebooksModule } from '../notebooks/notebooks.module';
import { GenerationGroundingService } from './generation/generation-grounding';
import { GenerationRequestManager } from './generation/generation-request-manager';
import { GenerationService } from './generation/generation.service';
import { SlidesBuilderService } from './slides/slides-builder.service';
import { StreamHandler } from './generation/stream-handler';
import { StudyMaterialFolderService } from './study-material-folder.service';
import { StudyMaterialFoldersController } from './study-material-folders.controller';
import { StudyMaterialService } from './study-material.service';
import { StudyMaterialsController } from './study-materials.controller';
import { TrashService } from './trash.service';
import { KokoroSpeechService } from './audio/kokoro-speech.service';

@Module({
  imports: [NotebooksModule],
  controllers: [StudyMaterialsController, StudyMaterialFoldersController],
  providers: [
    StudyMaterialService,
    StudyMaterialFolderService,
    TrashService,
    GenerationRequestManager,
    GenerationGroundingService,
    StreamHandler,
    GenerationService,
    SlidesBuilderService,
    KokoroSpeechService,
  ],
  exports: [
    StudyMaterialService,
    StudyMaterialFolderService,
    TrashService,
    GenerationService,
    SlidesBuilderService,
  ],
})
export class StudyMaterialsModule {}
