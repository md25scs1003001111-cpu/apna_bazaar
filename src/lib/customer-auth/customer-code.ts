import type { Prisma } from "@prisma/client";
import {
  formatCustomerCodeFromSequence,
  isSafeToRetryCustomerCodeAllocation,
} from "./normalization";

/**
 * Collision-safe sequential Customer ID allocation via `public.customer_code_seq`.
 * Initialized dynamically above the max existing numeric suffix (`873532`).
 */
export async function allocateCustomerCode(
  tx: Prisma.TransactionClient
): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ seq: string }>>`
    SELECT nextval('public.customer_code_seq')::text AS seq
  `;
  const seq = rows[0]?.seq;
  if (!seq) {
    throw new Error("Failed to allocate next value from public.customer_code_seq.");
  }
  return formatCustomerCodeFromSequence(seq);
}

/**
 * Runs a customer creation transaction with bounded retry ONLY on
 * `customer_profiles_customer_code_key` unique collisions (23505 / P2002).
 * Email and phone unique conflicts fail immediately (never retried or merged).
 */
export async function withCustomerCodeAllocationRetry<T>(
  operation: (attempt: number) => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (!isSafeToRetryCustomerCodeAllocation(error) || attempt >= maxAttempts) {
        throw error;
      }
    }
  }
  throw lastError;
}
