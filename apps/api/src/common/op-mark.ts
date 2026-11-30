import { Prisma } from '@prisma/client';

/** Operação vinda da fila do app: o id impede aplicar duas vezes e `at` é a hora em que o aluno fez. */
export interface OpMark {
  id: string;
  at: Date;
}

/**
 * Registra a operação dentro da mesma transação que grava o progresso. Se o id já existe, o banco
 * recusa (P2002) e a transação inteira é desfeita, então reenviar a mesma operação não duplica nada.
 */
export async function claimOp(
  tx: Prisma.TransactionClient,
  userId: string,
  kind: string,
  op: OpMark | undefined,
): Promise<void> {
  if (!op) return;
  await tx.syncOp.create({ data: { id: op.id, userId, kind } });
}
