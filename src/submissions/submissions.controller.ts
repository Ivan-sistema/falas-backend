import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AdminAuthGuard, AdminRoleGuard } from '../auth/admin-auth.guard.js';
import type { UploadedImage } from '../media/media.service.js';
import {
  CreateSponsorshipInquiryDto,
  CreateStorySubmissionDto,
  UpdateSponsorshipActiveDto,
} from './submissions.dto.js';
import { SubmissionsService } from './submissions.service.js';

const ALLOWED_LOGO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

@Controller('submissions')
export class SubmissionsController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Post('stories')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  submitStory(@Body() dto: CreateStorySubmissionDto) {
    return this.submissions.submitStory(dto);
  }

  @Get('stories')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  findStorySubmissions() {
    return this.submissions.findStorySubmissions();
  }

  @Post('sponsorships')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('logo', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_request, file, callback) => {
        if (!ALLOWED_LOGO_TYPES.has(file.mimetype)) {
          callback(
            new BadRequestException('Envie uma foto PNG, JPEG ou WebP.'),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  submitSponsorship(
    @Body() dto: CreateSponsorshipInquiryDto,
    @UploadedFile() logo?: UploadedImage,
  ) {
    return this.submissions.submitSponsorship(dto, logo);
  }

  @Get('sponsorships')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  findSponsorshipInquiries() {
    return this.submissions.findSponsorshipInquiries();
  }

  @Patch('sponsorships/:id/active')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  setSponsorshipActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSponsorshipActiveDto,
  ) {
    return this.submissions.setSponsorshipActive(id, dto.isActive);
  }
}
