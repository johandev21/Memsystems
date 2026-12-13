import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { WebSearchJobsService } from './web-search-jobs.service';
import { WebSearchService } from './web-search.service';
import {
  DismissWebSearchCandidatesDto,
  WebSearchDto,
} from '../dto/web-search.dto';
import { ImportWebSearchResultsDto } from '../dto/import-web-search-results.dto';

@ApiTags('Sources')
@Controller()
export class SourceWebSearchController {
  constructor(
    private readonly webSearchService: WebSearchService,
    private readonly webSearchJobsService: WebSearchJobsService,
  ) {}

  @Post('notebooks/:notebookId/sources/web-search')
  @ApiOperation({
    summary: 'Start Web Search',
    description:
      'Enqueues a Web Search for candidate Sources for the Notebook.',
  })
  @ApiParam({ name: 'notebookId', description: 'Notebook id.' })
  @ApiBody({ type: WebSearchDto })
  @ApiCreatedResponse({ description: 'The queued Web Search job.' })
  @UsePipes(new ZodValidationPipe(WebSearchDto.schema))
  async webSearch(
    @Param('notebookId') notebookId: string,
    @Body() body: WebSearchDto,
  ) {
    return this.webSearchJobsService.enqueue(notebookId, body);
  }

  @Get('notebooks/:notebookId/sources/web-search/latest')
  @ApiOperation({
    summary: 'Get latest Web Search',
    description:
      'Returns the most recent Web Search job for the Notebook, including its candidates.',
  })
  @ApiParam({ name: 'notebookId', description: 'Notebook id.' })
  @ApiOkResponse({ description: 'The latest Web Search job, or null.' })
  async latestWebSearchJob(@Param('notebookId') notebookId: string) {
    return this.webSearchJobsService.latest(notebookId);
  }

  @Delete('notebooks/:notebookId/sources/web-search/latest')
  @ApiOperation({
    summary: 'Dismiss Web Search',
    description: 'Dismisses the latest Web Search job for the Notebook.',
  })
  @ApiParam({ name: 'notebookId', description: 'Notebook id.' })
  @ApiOkResponse({ description: 'Web Search dismissed.' })
  async dismissWebSearchJob(@Param('notebookId') notebookId: string) {
    await this.webSearchJobsService.dismiss(notebookId);
  }

  @Post('notebooks/:notebookId/sources/web-search/dismiss-candidates')
  @UsePipes(new ZodValidationPipe(DismissWebSearchCandidatesDto.schema))
  async dismissWebSearchCandidates(
    @Param('notebookId') notebookId: string,
    @Body() body: DismissWebSearchCandidatesDto,
  ) {
    await this.webSearchJobsService.removeCandidates(notebookId, body.urls);
  }

  @Post('notebooks/:notebookId/sources/web-search/import')
  @ApiOperation({
    summary: 'Import Web Search results',
    description:
      'Imports selected Web Search candidates into the Notebook as Sources.',
  })
  @ApiParam({ name: 'notebookId', description: 'Notebook id.' })
  @ApiBody({ type: ImportWebSearchResultsDto })
  @ApiCreatedResponse({ description: 'The imported Sources.' })
  @UsePipes(new ZodValidationPipe(ImportWebSearchResultsDto.schema))
  async webSearchImport(
    @Param('notebookId') notebookId: string,
    @Body() body: ImportWebSearchResultsDto,
  ) {
    const response = await this.webSearchService.import(notebookId, {
      candidates: body.candidates,
      query: body.query ?? '',
    });
    await this.webSearchJobsService.removeCandidates(
      notebookId,
      response.results
        .filter(
          (result) =>
            result.status === 'added' || result.status === 'duplicate',
        )
        .map((result) => result.url),
    );
    return response;
  }
}
