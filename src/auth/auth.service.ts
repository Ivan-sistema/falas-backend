import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { DatabaseService } from '../database/database.service.js';
import type { AdminPrincipal } from './auth.types.js';
import { LoginDto } from './auth.dto.js';
import type { AdminRole } from './auth.types.js';

interface AdminRecord {
  id: string;
  email: string;
  password_hash: string;
  role: AdminRole;
  sections: string[];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly jwt: JwtService,
  ) {}

  async login(
    credentials: LoginDto,
  ): Promise<{ token: string; admin: AdminPrincipal }> {
    const result = await this.database.query<AdminRecord>(
      `SELECT
         u.id,
         u.email,
         u.password_hash,
         u.role,
         COALESCE(array_agg(s.category ORDER BY s.category)
           FILTER (WHERE s.category IS NOT NULL), '{}') AS sections
       FROM admin_users u
       LEFT JOIN editor_sections s ON s.admin_user_id = u.id
       WHERE u.email = $1 AND u.is_active = TRUE
       GROUP BY u.id`,
      [credentials.email.trim().toLowerCase()],
    );
    const admin = result.rows[0];
    const passwordMatches = admin
      ? await compare(credentials.password, admin.password_hash)
      : false;

    if (!admin || !passwordMatches) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const principal = {
      id: admin.id,
      email: admin.email,
      role: admin.role,
      sections: admin.sections,
    };
    const token = await this.jwt.signAsync({
      sub: principal.id,
      email: principal.email,
    });

    return { token, admin: principal };
  }
}
