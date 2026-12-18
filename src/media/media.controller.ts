import {
  BadRequestException,
  Controller,
  Delete,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  AdminAuthGuard,
  AdminRoleGuard,
} from '../auth/admin-auth.guard.js';
import { MediaService } from './media.service.js';
import type { UploadedImage } from './media.service.js';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('upload')
  @UseGuards(AdminAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_request, file, callback) => {
        if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
          callback(new BadRequestException('Envie uma imagem PNG, JPEG ou WebP.'), false);
          return;
        }
        callback(null, true);
      },
    }),
  )
  upload(@UploadedFile() file?: UploadedImage) {
    return this.media.saveImage(file);
  }

  @Delete(':filename')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  async remove(@Param('filename') filename: string): Promise<void> {
    await this.media.removeImage(filename);
  }
}
