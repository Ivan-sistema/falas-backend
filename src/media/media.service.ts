import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DatabaseService } from '../database/database.service.js';

export interface UploadedImage {
  mimetype: string;
  buffer: Buffer;
  size: number;
}

interface ImageFormat {
  extension: 'png' | 'jpg' | 'webp';
  mimeType: string;
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const UPLOAD_DIRECTORY = resolve(process.cwd(), 'uploads');

@Injectable()
export class MediaService {
  constructor(private readonly database: DatabaseService) {}

  async saveImage(file: UploadedImage | undefined): Promise<{ url: string }> {
    if (!file || !Buffer.isBuffer(file.buffer)) {
      throw new BadRequestException('Selecione uma imagem para enviar.');
    }
    if (file.size > MAX_IMAGE_SIZE) {
      throw new BadRequestException('A imagem deve ter no máximo 5 MB.');
    }

    const format = this.detectFormat(file.buffer);
    if (!format || format.mimeType !== file.mimetype) {
      throw new BadRequestException(
        'Envie uma imagem PNG, JPEG ou WebP válida.',
      );
    }

    const filename = `${randomUUID()}.${format.extension}`;
    await mkdir(UPLOAD_DIRECTORY, { recursive: true });
    await writeFile(resolve(UPLOAD_DIRECTORY, filename), file.buffer, {
      flag: 'wx',
    });

    return { url: `/uploads/${filename}` };
  }

  async removeImage(filename: string): Promise<void> {
    if (!/^[a-f0-9-]{36}\.(?:png|jpg|webp)$/.test(filename)) {
      throw new BadRequestException('Nome de imagem inválido.');
    }

    const url = `/uploads/${filename}`;
    const references = await this.database.query(
      `SELECT 1 FROM stories WHERE image_url = $1
       UNION ALL
       SELECT 1 FROM sponsorship_inquiries WHERE logo_url = $1
       LIMIT 1`,
      [url],
    );
    if (references.rowCount) {
      throw new ConflictException('A imagem está sendo usada por uma matéria.');
    }

    try {
      await unlink(resolve(UPLOAD_DIRECTORY, filename));
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        throw new NotFoundException('Imagem não encontrada.');
      }
      throw error;
    }
  }

  private detectFormat(buffer: Buffer): ImageFormat | undefined {
    if (
      buffer.length >= 8 &&
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ) {
      return { extension: 'png', mimeType: 'image/png' };
    }
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return { extension: 'jpg', mimeType: 'image/jpeg' };
    }
    if (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    ) {
      return { extension: 'webp', mimeType: 'image/webp' };
    }
    return undefined;
  }
}
