import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UsePipes,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { StudyMaterialFolderService } from './study-material-folder.service';
import { CreateStudyMaterialFolderDto } from './dto/create-study-material-folder.dto';
import { UpdateStudyMaterialFolderDto } from './dto/update-study-material-folder.dto';

@ApiTags('Study Materials')
@Controller()
export class StudyMaterialFoldersController {
  constructor(private readonly folderService: StudyMaterialFolderService) {}

  @Get('notebooks/:notebookId/folders')
  @ApiOperation({
    summary: 'List Study Material Folders',
    description: 'Lists the Study Material Folder tree for the Notebook.',
  })
  @ApiParam({ name: 'notebookId', description: 'Notebook id.' })
  @ApiOkResponse({ description: 'Study Material Folders.' })
  async listFolders(@Param('notebookId') notebookId: string) {
    return this.folderService.list(notebookId);
  }

  @Post('notebooks/:notebookId/folders')
  @ApiOperation({
    summary: 'Create Study Material Folder',
    description:
      'Creates a Study Material Folder inside the Notebook, optionally with a parent folder.',
  })
  @ApiParam({ name: 'notebookId', description: 'Notebook id.' })
  @ApiBody({ type: CreateStudyMaterialFolderDto })
  @ApiCreatedResponse({ description: 'The created Study Material Folder.' })
  @UsePipes(new ZodValidationPipe(CreateStudyMaterialFolderDto.schema))
  async createFolder(
    @Param('notebookId') notebookId: string,
    @Body() body: CreateStudyMaterialFolderDto,
  ) {
    return this.folderService.create(notebookId, body);
  }

  @Patch('folders/:id')
  @ApiOperation({
    summary: 'Update Study Material Folder',
    description: 'Renames a Study Material Folder or changes its parent.',
  })
  @ApiParam({ name: 'id', description: 'Study Material Folder id.' })
  @ApiBody({ type: UpdateStudyMaterialFolderDto })
  @ApiOkResponse({ description: 'The updated Study Material Folder.' })
  @UsePipes(new ZodValidationPipe(UpdateStudyMaterialFolderDto.schema))
  async updateFolder(
    @Param('id') id: string,
    @Body() body: UpdateStudyMaterialFolderDto,
  ) {
    return this.folderService.update(id, body);
  }

  @Delete('folders/:id')
  @ApiOperation({
    summary: 'Delete Study Material Folder',
    description: 'Moves the Study Material Folder and its contents to Trash.',
  })
  @ApiParam({ name: 'id', description: 'Study Material Folder id.' })
  @ApiOkResponse({ description: 'The deleted Study Material Folder.' })
  async deleteFolder(@Param('id') id: string) {
    return this.folderService.delete(id);
  }

  @Post('folders/:id/restore')
  @ApiOperation({
    summary: 'Restore Study Material Folder',
    description: 'Restores the Study Material Folder from Trash.',
  })
  @ApiParam({ name: 'id', description: 'Study Material Folder id.' })
  @ApiCreatedResponse({ description: 'The restored Study Material Folder.' })
  async restoreFolder(@Param('id') id: string) {
    return this.folderService.restore(id);
  }
}
