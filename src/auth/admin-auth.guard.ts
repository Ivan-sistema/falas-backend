import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service.js';
import type {
  AdminPrincipal,
  AdminRole,
  AuthenticatedRequest,
} from './auth.types.js';

interface AdminTokenPayload {
  sub: string;
}

interface AdminSessionRow {
  id: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  sections: string[];
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly database: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.cookies?.['falas_session'];

    if (!token) {
      throw new UnauthorizedException('Entre para acessar o painel.');
    }

    let payload: AdminTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AdminTokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Sua sessão expirou. Entre novamente.');
    }

    const result = await this.database.query<AdminSessionRow>(
      `SELECT
         u.id,
         u.email,
         u.role,
         u.is_active,
         COALESCE(array_agg(s.category ORDER BY s.category)
           FILTER (WHERE s.category IS NOT NULL), '{}') AS sections
       FROM admin_users u
       LEFT JOIN editor_sections s ON s.admin_user_id = u.id
       WHERE u.id = $1
       GROUP BY u.id`,
      [payload.sub],
    );
    const session = result.rows[0];
    if (!session?.is_active) {
      throw new UnauthorizedException('Esta conta está inativa. Entre em contato com o administrador.');
    }

    request.admin = {
      id: session.id,
      email: session.email,
      role: session.role,
      sections: session.sections,
    } satisfies AdminPrincipal;
    return true;
  }
}

@Injectable()
export class AdminRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request =
      context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.admin?.role !== 'admin') {
      throw new ForbiddenException('Somente o administrador pode acessar esta área.');
    }
    return true;
  }
}
