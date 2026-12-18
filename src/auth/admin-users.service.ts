import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcryptjs';
import { DatabaseService } from '../database/database.service.js';
import {
  CreateEditorDto,
  UpdateEditorSectionsDto,
  UpdateEditorStatusDto,
} from './admin-users.dto.js';

export interface EditorRow {
  id: string;
  email: string;
  is_active: boolean;
  sections: string[];
}

@Injectable()
export class AdminUsersService {
  constructor(private readonly database: DatabaseService) {}

  async findEditors(): Promise<EditorRow[]> {
    const result = await this.database.query<EditorRow>(
      `SELECT
         u.id,
         u.email,
         u.is_active,
         COALESCE(array_agg(s.category ORDER BY s.category)
           FILTER (WHERE s.category IS NOT NULL), '{}') AS sections
       FROM admin_users u
       LEFT JOIN editor_sections s ON s.admin_user_id = u.id
       WHERE u.role = 'editor'
       GROUP BY u.id
       ORDER BY u.email`,
    );
    return result.rows;
  }

  async createEditor(dto: CreateEditorDto): Promise<EditorRow> {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await hash(dto.password, 12);
    try {
      const result = await this.database.query<EditorRow>(
        `WITH new_editor AS (
           INSERT INTO admin_users (email, password_hash, role)
           VALUES ($1, $2, 'editor')
           RETURNING id, email, is_active
         ),
         assigned_sections AS (
           INSERT INTO editor_sections (admin_user_id, category)
           SELECT new_editor.id, requested.category
           FROM new_editor
           CROSS JOIN unnest($3::text[]) AS requested(category)
           RETURNING category
         )
         SELECT
           new_editor.id,
           new_editor.email,
           new_editor.is_active,
           array_agg(assigned_sections.category ORDER BY assigned_sections.category) AS sections
         FROM new_editor
         CROSS JOIN assigned_sections
         GROUP BY new_editor.id, new_editor.email, new_editor.is_active`,
        [email, passwordHash, dto.sections],
      );
      if (!result.rows[0]) {
        throw new ConflictException('Não foi possível criar o editor.');
      }
      return result.rows[0];
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException('Já existe um usuário com este e-mail.');
      }
      throw error;
    }
  }

  async updateSections(
    id: string,
    dto: UpdateEditorSectionsDto,
  ): Promise<EditorRow> {
    return this.database.transaction(async (client) => {
      const editor = await client.query<{ id: string }>(
        `SELECT id FROM admin_users WHERE id = $1 AND role = 'editor' FOR UPDATE`,
        [id],
      );
      if (!editor.rows[0]) {
        throw new NotFoundException('Editor não encontrado.');
      }

      await client.query(
        'DELETE FROM editor_sections WHERE admin_user_id = $1',
        [id],
      );
      await client.query(
        `INSERT INTO editor_sections (admin_user_id, category)
         SELECT $1, requested.category
         FROM unnest($2::text[]) AS requested(category)`,
        [id, dto.sections],
      );
      const result = await client.query<EditorRow>(
        `SELECT
           u.id,
           u.email,
           u.is_active,
           array_agg(s.category ORDER BY s.category) AS sections
         FROM admin_users u
         JOIN editor_sections s ON s.admin_user_id = u.id
         WHERE u.id = $1
         GROUP BY u.id`,
        [id],
      );
      return result.rows[0];
    });
  }

  async setActive(
    id: string,
    dto: UpdateEditorStatusDto,
  ): Promise<{ id: string; isActive: boolean }> {
    const result = await this.database.query<{ id: string; is_active: boolean }>(
      `UPDATE admin_users
       SET is_active = $1
       WHERE id = $2 AND role = 'editor'
       RETURNING id, is_active`,
      [dto.isActive, id],
    );
    const editor = result.rows[0];
    if (!editor) {
      throw new NotFoundException('Editor não encontrado.');
    }
    return { id: editor.id, isActive: editor.is_active };
  }
}
