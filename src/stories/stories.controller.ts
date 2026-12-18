import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AdminAuthGuard } from '../auth/admin-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import {
  CreateStoryDto,
  UpdatePublishedDto,
  UpdateStoryDto,
} from './stories.dto.js';
import { StoriesService } from './stories.service.js';

@Controller('stories')
export class StoriesController {
  constructor(private readonly stories: StoriesService) {}

  @Get()
  findPublished() {
    return this.stories.findPublished();
  }

  @Get('admin')
  @UseGuards(AdminAuthGuard)
  findAll(@Req() request: AuthenticatedRequest) {
    return this.stories.findAll(request.admin);
  }

  @Get(':slug')
  findPublishedBySlug(@Param('slug') slug: string) {
    return this.stories.findPublishedBySlug(slug);
  }

  @Post('admin')
  @UseGuards(AdminAuthGuard)
  create(
    @Body() dto: CreateStoryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.stories.create(dto, request.admin);
  }

  @Patch('admin/:id')
  @UseGuards(AdminAuthGuard)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateStoryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.stories.update(id, dto, request.admin);
  }

  @Patch('admin/:id/published')
  @UseGuards(AdminAuthGuard)
  setPublished(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePublishedDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.stories.setPublished(id, dto.published, request.admin);
  }

  @Delete('admin/:id')
  @UseGuards(AdminAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.stories.remove(id, request.admin);
  }
}
