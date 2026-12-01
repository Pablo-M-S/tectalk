import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

/** Acrescenta o tamanho do pool à URL, a menos que ela já traga o seu. */
export function withPool(url: string, size: number, timeoutSeconds: number): string {
  const parsed = new URL(url);
  if (!parsed.searchParams.has('connection_limit')) parsed.searchParams.set('connection_limit', String(size));
  if (!parsed.searchParams.has('pool_timeout')) parsed.searchParams.set('pool_timeout', String(timeoutSeconds));
  return parsed.toString();
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ datasourceUrl: withPool(env.DATABASE_URL, env.DB_POOL_SIZE, env.DB_POOL_TIMEOUT) });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
