import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { AdminPrincipal } from '../auth/auth.types.js';
import { CreateStoryDto, UpdateStoryDto } from './stories.dto.js';
import { toStory } from './stories.types.js';
import type { Story, StoryRow } from './stories.types.js';

@Injectable()
export class StoriesService {
  constructor(private readonly database: DatabaseService) {}

  async findPublished(): Promise<Story[]> {
    const result = await this.database.query<StoryRow>(
      `SELECT id, slug, category, headline, summary, body, author, image_url, image_alt, reading_time, published
       FROM stories
       WHERE published = TRUE
       ORDER BY sort_order ASC, created_at DESC`,
    );
    return result.rows.map(toStory);
  }

  async findPublishedBySlug(slug: string): Promise<Story> {
    const result = await this.database.query<StoryRow>(
      `SELECT id, slug, category, headline, summary, body, author, image_url, image_alt, reading_time, published
       FROM stories
       WHERE slug = $1 AND published = TRUE`,
      [slug],
    );
    const story = result.rows[0];
    if (!story) {
      throw new NotFoundException('Matéria não encontrada.');
    }
    return toStory(story);
  }

  async findAll(admin: AdminPrincipal): Promise<Story[]> {
    const result =
      admin.role === 'admin'
        ? await this.database.query<StoryRow>(
            `SELECT id, slug, category, headline, summary, body, author, image_url, image_alt, reading_time, published
             FROM stories
             ORDER BY created_at DESC`,
          )
        : await this.database.query<StoryRow>(
            `SELECT id, slug, category, headline, summary, body, author, image_url, image_alt, reading_time, published
             FROM stories
             WHERE category = ANY($1::text[])
             ORDER BY created_at DESC`,
            [admin.sections],
          );
    return result.rows.map(toStory);
  }

  async create(dto: CreateStoryDto, admin: AdminPrincipal): Promise<Story> {
    this.assertCanEditSection(admin, dto.category);
    const readingTime = Math.max(
      1,
      Math.ceil(`${dto.summary} ${dto.body}`.trim().split(/\s+/).length / 180),
    );
    const baseSlug = this.slugify(dto.headline) || 'materia';

    for (let suffix = 1; suffix <= 100; suffix += 1) {
      const slug = suffix === 1 ? baseSlug : `${baseSlug}-${suffix}`;
      const result = await this.database.query<StoryRow>(
        `INSERT INTO stories (slug, category, headline, summary, body, author, image_url, image_alt, reading_time, published)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE)
         ON CONFLICT (slug) DO NOTHING
         RETURNING id, slug, category, headline, summary, body, author, image_url, image_alt, reading_time, published`,
        [
          slug,
          dto.category,
          dto.headline.trim(),
          dto.summary.trim(),
          dto.body.trim(),
          dto.author.trim(),
          dto.imageUrl ?? '',
          dto.imageAlt?.trim() ?? '',
          readingTime,
        ],
      );
      if (result.rows[0]) {
        return toStory(result.rows[0]);
      }
    }

    throw new Error(`Could not allocate a unique article slug for "${baseSlug}".`);
  }

  async setPublished(
    id: string,
    published: boolean,
    admin: AdminPrincipal,
  ): Promise<Story> {
    await this.assertCanEditStory(id, admin);
    const result = await this.database.query<StoryRow>(
      `UPDATE stories
       SET published = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, slug, category, headline, summary, body, author, image_url, image_alt, reading_time, published`,
      [published, id],
    );
    const story = result.rows[0];
    if (!story) {
      throw new NotFoundException('Matéria não encontrada.');
    }
    return toStory(story);
  }

  async update(
    id: string,
    dto: UpdateStoryDto,
    admin: AdminPrincipal,
  ): Promise<Story> {
    await this.assertCanEditStory(id, admin);
    this.assertCanEditSection(admin, dto.category);
    const readingTime = Math.max(
      1,
      Math.ceil(`${dto.summary} ${dto.body}`.trim().split(/\s+/).length / 180),
    );
    const baseSlug = this.slugify(dto.headline) || 'materia';

    for (let suffix = 1; suffix <= 100; suffix += 1) {
      const slug = suffix === 1 ? baseSlug : `${baseSlug}-${suffix}`;
      try {
        const result = await this.database.query<StoryRow>(
          `UPDATE stories
           SET slug = $1,
               category = $2,
               headline = $3,
               summary = $4,
               body = $5,
               author = $6,
               image_url = $7,
               image_alt = $8,
               reading_time = $9,
               updated_at = NOW()
           WHERE id = $10
           RETURNING id, slug, category, headline, summary, body, author, image_url, image_alt, reading_time, published`,
          [
            slug,
            dto.category,
            dto.headline.trim(),
            dto.summary.trim(),
            dto.body.trim(),
            dto.author.trim(),
            dto.imageUrl ?? '',
            dto.imageAlt?.trim() ?? '',
            readingTime,
            id,
          ],
        );
        if (result.rows[0]) {
          return toStory(result.rows[0]);
        }
        throw new NotFoundException('Matéria não encontrada.');
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === '23505'
        ) {
          continue;
        }
        throw error;
      }
    }

    throw new ConflictException('Não foi possível gerar uma URL única para esta matéria.');
  }

  async remove(id: string, admin: AdminPrincipal): Promise<void> {
    await this.assertCanEditStory(id, admin);
    const result = await this.database.query(
      'DELETE FROM stories WHERE id = $1',
      [id],
    );
    if (result.rowCount === 0) {
      throw new NotFoundException('Matéria não encontrada.');
    }
  }

  private slugify(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('pt-BR')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 100)
      .replace(/-$/g, '');
  }

  private assertCanEditSection(admin: AdminPrincipal, category: string): void {
    if (admin.role === 'editor' && !admin.sections.includes(category)) {
      throw new ForbiddenException('Seu perfil não pode publicar nesta editoria.');
    }
  }

  private async assertCanEditStory(
    id: string,
    admin: AdminPrincipal,
  ): Promise<void> {
    const result = await this.database.query<{ category: string }>(
      'SELECT category FROM stories WHERE id = $1',
      [id],
    );
    const story = result.rows[0];
    if (!story) {
      throw new NotFoundException('Matéria não encontrada.');
    }
    this.assertCanEditSection(admin, story.category);
  }
}
