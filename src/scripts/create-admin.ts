import 'dotenv/config';
import { hash } from 'bcryptjs';
import { Pool } from 'pg';

const email = process.env['ADMIN_EMAIL']?.trim().toLowerCase();
const password = process.env['ADMIN_PASSWORD'];
const connectionString = process.env['DATABASE_URL'];

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Set ADMIN_EMAIL to a valid e-mail address.');
}
if (!password || password.length < 12 || password.length > 128) {
  throw new Error('ADMIN_PASSWORD must contain between 12 and 128 characters.');
}
if (!connectionString) {
  throw new Error('DATABASE_URL is required to create an administrator.');
}

const pool = new Pool({ connectionString });
try {
  const passwordHash = await hash(password, 12);
  await pool.query(
    `INSERT INTO admin_users (email, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [email, passwordHash],
  );
  console.log(`Administrator ${email} is ready.`);
} finally {
  await pool.end();
}
