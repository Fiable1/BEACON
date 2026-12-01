import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const integerString = (fallback: number, min = 0) =>
  z.coerce.number().int().min(min).default(fallback);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: integerString(4000, 1),
    API_PREFIX: z.string().default('api/v1'),
    PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
    FRONTEND_URL: z.string().url().default('http://localhost:3000'),
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    TRUST_PROXY: booleanString.default(false),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_ACCESS_TTL: z.string().default('15m'),
    REFRESH_TOKEN_TTL_DAYS: integerString(7, 1),
    PASSWORD_RESET_TTL_MINUTES: integerString(60, 5),
    ARGON2_MEMORY_COST: integerString(19456, 8192),
    ARGON2_TIME_COST: integerString(2, 1),
    ARGON2_PARALLELISM: integerString(1, 1),
    AUTH_MAX_FAILED_ATTEMPTS: integerString(5, 1),
    AUTH_LOCK_MINUTES: integerString(15, 1),
    COOKIE_DOMAIN: z.string().optional().default(''),
    COOKIE_SECURE: booleanString.default(false),

    THROTTLE_TTL_MS: integerString(60000, 1000),
    THROTTLE_LIMIT: integerString(120, 1),
    THROTTLE_LOGIN_LIMIT: integerString(10, 1),
    THROTTLE_CONTACT_LIMIT: integerString(5, 1),
    THROTTLE_APPLICATION_LIMIT: integerString(5, 1),

    REDIS_URL: z.string().optional().default(''),
    QUEUE_ENABLED: booleanString.default(true),

    MAIL_ENABLED: booleanString.default(false),
    SMTP_HOST: z.string().optional().default(''),
    SMTP_PORT: integerString(587, 1),
    SMTP_SECURE: booleanString.default(false),
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASSWORD: z.string().optional().default(''),
    MAIL_FROM: z.string().default('BEACON Tech Rwanda <no-reply@example.com>'),
    ADMIN_NOTIFICATION_EMAILS: z.string().optional().default(''),
    CONTACT_INBOX_EMAIL: z.string().optional().default(''),

    STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
    UPLOAD_DIR: z.string().default('./uploads'),
    UPLOAD_MAX_MB: integerString(10, 1),
    S3_ENDPOINT: z.string().optional().default(''),
    S3_REGION: z.string().default('auto'),
    S3_BUCKET: z.string().optional().default(''),
    S3_ACCESS_KEY_ID: z.string().optional().default(''),
    S3_SECRET_ACCESS_KEY: z.string().optional().default(''),
    S3_FORCE_PATH_STYLE: booleanString.default(false),
    S3_PUBLIC_BASE_URL: z.string().optional().default(''),
    S3_SIGNED_URL_EXPIRES_SECONDS: integerString(300, 30),

    TURNSTILE_SECRET_KEY: z.string().optional().default(''),

    SEED_ADMIN_EMAIL: z.string().optional().default(''),
    SEED_ADMIN_PASSWORD: z.string().optional().default(''),
    SEED_ADMIN_FIRST_NAME: z.string().default('BEACON'),
    SEED_ADMIN_LAST_NAME: z.string().default('Administrator'),

    NEXT_PUBLIC_SITE_URL: z.string().optional().default('http://localhost:3000'),
    API_URL_INTERNAL: z.string().optional().default('http://localhost:4000/api/v1'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.JWT_ACCESS_SECRET.includes('CHANGE_ME')) {
        ctx.addIssue({ code: 'custom', path: ['JWT_ACCESS_SECRET'], message: 'Replace the placeholder JWT secret before running in production.' });
      }
      if (env.STORAGE_PROVIDER === 's3' && (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY)) {
        ctx.addIssue({ code: 'custom', path: ['S3_BUCKET'], message: 'S3 storage requires S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY.' });
      }
      if (env.MAIL_ENABLED && !env.SMTP_HOST) {
        ctx.addIssue({ code: 'custom', path: ['SMTP_HOST'], message: 'MAIL_ENABLED requires SMTP_HOST.' });
      }
    }
    if (env.STORAGE_PROVIDER === 's3' && !env.S3_BUCKET) {
      ctx.addIssue({ code: 'custom', path: ['S3_BUCKET'], message: 'S3 storage requires S3_BUCKET.' });
    }
  });

export type ValidatedEnv = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): ValidatedEnv {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'environment'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return result.data;
}
