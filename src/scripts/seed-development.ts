import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { hash } from 'bcryptjs';
import { Pool } from 'pg';

const email = process.env['LOCAL_ADMIN_EMAIL']?.trim().toLowerCase();
const password = process.env['LOCAL_ADMIN_PASSWORD'];
const connectionString = process.env['DATABASE_URL'];

if (process.env['NODE_ENV'] !== 'development') {
  throw new Error('Development seed data can only be created with NODE_ENV=development.');
}
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Set LOCAL_ADMIN_EMAIL to a valid local e-mail address.');
}
if (!password || password.length < 6 || password.length > 128) {
  throw new Error('Set LOCAL_ADMIN_PASSWORD to a password between 6 and 128 characters.');
}
if (!connectionString) {
  throw new Error('DATABASE_URL is required to seed local administrators.');
}

const pool = new Pool({ connectionString });
try {
  const localPasswordHash = await hash(password, 12);
  await pool.query(
    `INSERT INTO admin_users (email, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE
     SET password_hash = EXCLUDED.password_hash,
         role = 'admin',
         is_active = TRUE`,
    [email, localPasswordHash],
  );

  const testEditors = [
    { email: 'editora@falas.local', sections: ['Cultura', 'Mulheres'] },
    { email: 'editor.cidade@falas.local', sections: ['Cidade', 'Negócios'] },
  ];
  for (const editor of testEditors) {
    const inaccessibleTestPassword = randomBytes(32).toString('base64url');
    const passwordHash = await hash(inaccessibleTestPassword, 12);
    const result = await pool.query<{ id: string }>(
      `INSERT INTO admin_users (email, password_hash, role)
       VALUES ($1, $2, 'editor')
       ON CONFLICT (email) DO UPDATE
       SET role = 'editor', is_active = TRUE
       RETURNING id`,
      [editor.email, passwordHash],
    );
    const editorId =
      result.rows[0]?.id ??
      (
        await pool.query<{ id: string }>(
          'SELECT id FROM admin_users WHERE email = $1',
          [editor.email],
        )
      ).rows[0]?.id;
    if (!editorId) {
      throw new Error(`Could not find seeded editor ${editor.email}.`);
    }

    await pool.query(
      `INSERT INTO editor_sections (admin_user_id, category)
       SELECT $1, requested.category
       FROM unnest($2::text[]) AS requested(category)
       ON CONFLICT DO NOTHING`,
      [editorId, editor.sections],
    );
  }

  const result = await pool.query<{ count: string }>(
    'SELECT count(*)::text AS count FROM admin_users',
  );
  console.log(`Local development administrators ready (${result.rows[0].count} accounts).`);
} finally {
  await pool.end();
}
