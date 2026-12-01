import { existsSync } from 'node:fs';
import { z } from 'zod';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'precisa ter ao menos 32 caracteres'),
  JWT_EXPIRES_IN_DAYS: z.coerce.number().int().positive().default(30),
  /** Requisições por minuto, por IP. Só se aumenta para testes de carga. */
  RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(120),
  /** Conexões abertas com o banco por instância e quanto esperar por uma livre (segundos). */
  DB_POOL_SIZE: z.coerce.number().int().positive().default(10),
  DB_POOL_TIMEOUT: z.coerce.number().int().positive().default(20),
  CORS_ORIGINS: z.string().default('*'),
  AUDIO_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Variáveis de ambiente inválidas:\n${issues}`);
  }
  return parsed.data;
}

export const env = loadEnv();
