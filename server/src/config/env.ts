import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  /** Public origin of this API when it differs from the web app's origin (e.g. https://api.example.com). Empty = same origin. */
  API_PUBLIC_URL: z.string().default('').transform((s) => s.replace(/\/$/, '')),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  FILE_URL_SECRET: z.string().min(32, 'FILE_URL_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL_MIN: z.coerce.number().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().default(7),
  STORAGE_DRIVER: z.enum(['local', 's3', 'cloudinary']).default('local'),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_UPLOAD_MB: z.coerce.number().default(5),
  EMAIL_PROVIDER: z.string().default('console'),
  EMAIL_FROM: z.string().default('no-reply@gateflow.example'),
  SMS_PROVIDER: z.string().default('none'),
  WHATSAPP_PROVIDER: z.string().default('none'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:\n', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const insecure = ['change-me', 'secret'];
if (parsed.data.NODE_ENV === 'production') {
  for (const k of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'FILE_URL_SECRET'] as const) {
    if (insecure.some((w) => parsed.data[k].startsWith(w))) {
      console.error(`${k} still has a placeholder value. Refusing to start in production.`);
      process.exit(1);
    }
  }
}

export const env = { ...parsed.data, isProd: parsed.data.NODE_ENV === 'production', corsOrigins: parsed.data.CORS_ORIGINS.split(',').map((s) => s.trim()) };
export const APP_VERSION = process.env.npm_package_version ?? '0.1.0';
