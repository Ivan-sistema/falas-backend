export function validateEnvironment(
  environment: Record<string, unknown>,
): Record<string, unknown> {
  const databaseUrl = environment['DATABASE_URL'];
  const jwtSecret = environment['JWT_SECRET'];
  const port = Number(environment['PORT'] ?? 3000);
  const webOrigin = environment['WEB_ORIGIN'] ?? 'http://localhost:4200';

  if (typeof databaseUrl !== 'string' || !databaseUrl.startsWith('postgres')) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
  }

  if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.');
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port.');
  }

  if (typeof webOrigin !== 'string' || !URL.canParse(webOrigin)) {
    throw new Error('WEB_ORIGIN must be a valid URL.');
  }

  return {
    ...environment,
    PORT: port,
    WEB_ORIGIN: webOrigin,
  };
}
