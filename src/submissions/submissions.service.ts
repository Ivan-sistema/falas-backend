import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { MediaService } from '../media/media.service.js';
import type { UploadedImage } from '../media/media.service.js';
import {
  CreateSponsorshipInquiryDto,
  CreateStorySubmissionDto,
} from './submissions.dto.js';

export interface StorySubmission {
  id: string;
  name: string;
  email: string;
  whatsapp: string | null;
  description: string;
  created_at: Date;
}

export interface SponsorshipInquiry {
  id: string;
  contact_name: string;
  email: string;
  whatsapp: string;
  person_type: 'individual' | 'company';
  company_name: string | null;
  company_description: string | null;
  subject: string;
  description: string;
  logo_url: string | null;
  is_active: boolean;
  created_at: Date;
}

@Injectable()
export class SubmissionsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly media: MediaService,
  ) {}

  async submitStory(
    dto: CreateStorySubmissionDto,
  ): Promise<{ received: true }> {
    await this.database.query(
      `INSERT INTO story_submissions (name, email, whatsapp, description)
       VALUES ($1, $2, $3, $4)`,
      [
        dto.name.trim(),
        dto.email.trim().toLowerCase(),
        dto.whatsapp?.trim() || null,
        dto.description.trim(),
      ],
    );
    return { received: true };
  }

  async findStorySubmissions(): Promise<StorySubmission[]> {
    const result = await this.database.query<StorySubmission>(
      `SELECT id, name, email, whatsapp, description, created_at
       FROM story_submissions
       ORDER BY created_at DESC`,
    );
    return result.rows;
  }

  async submitSponsorship(
    dto: CreateSponsorshipInquiryDto,
    file?: UploadedImage,
  ): Promise<{ received: true }> {
    const uploaded = file ? await this.media.saveImage(file) : undefined;
    try {
      await this.database.query(
        `INSERT INTO sponsorship_inquiries (
           contact_name, email, whatsapp, person_type, company_name,
           company_description, subject, description, logo_url
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          dto.contactName.trim(),
          dto.email.trim().toLowerCase(),
          dto.whatsapp.trim(),
          dto.personType,
          dto.personType === 'company' ? dto.companyName?.trim() : null,
          dto.personType === 'company' ? dto.companyDescription?.trim() : null,
          dto.subject.trim(),
          dto.description.trim(),
          uploaded?.url ?? null,
        ],
      );
    } catch (error) {
      if (uploaded) {
        await this.media.removeImage(uploaded.url.split('/').pop()!);
      }
      throw error;
    }
    return { received: true };
  }

  async findSponsorshipInquiries(): Promise<SponsorshipInquiry[]> {
    const result = await this.database.query<SponsorshipInquiry>(
      `SELECT id, contact_name, email, whatsapp, person_type, company_name,
              company_description, subject, description, logo_url, is_active,
              created_at
       FROM sponsorship_inquiries
       ORDER BY created_at DESC`,
    );
    return result.rows;
  }

  async setSponsorshipActive(
    id: string,
    isActive: boolean,
  ): Promise<{ id: string; isActive: boolean }> {
    const inquiry = await this.database.query<{ logo_url: string | null }>(
      'SELECT logo_url FROM sponsorship_inquiries WHERE id = $1',
      [id],
    );
    const existing = inquiry.rows[0];
    if (!existing) {
      throw new NotFoundException('Solicitação de patrocínio não encontrada.');
    }
    if (isActive && !existing.logo_url) {
      throw new BadRequestException(
        'Envie uma foto ou logotipo antes de ativar este parceiro.',
      );
    }

    await this.database.query(
      `UPDATE sponsorship_inquiries
       SET is_active = $1, updated_at = NOW()
       WHERE id = $2`,
      [isActive, id],
    );
    return { id, isActive };
  }

  async findActivePartners(): Promise<
    { id: string; name: string; logo_url: string }[]
  > {
    const result = await this.database.query<{
      id: string;
      name: string;
      logo_url: string;
    }>(
      `SELECT id,
              COALESCE(company_name, contact_name) AS name,
              logo_url
       FROM sponsorship_inquiries
       WHERE is_active = TRUE AND logo_url IS NOT NULL
       ORDER BY updated_at DESC, created_at DESC`,
    );
    return result.rows;
  }
}
