import "server-only";
import { serverConfig } from "@/lib/config/server";
import { MemoryStore } from "./memory";
import type { PaymentStore } from "./types";

export type { PaymentStore, ReserveResult } from "./types";

const globalStore = globalThis as unknown as { __taStore?: PaymentStore };

/**
 * Returns the payment store. Memory is per-process and only safe for a single
 * operator-run instance; public live payments require a durable store.
 */
export function paymentStore(): PaymentStore {
  if (!globalStore.__taStore) {
    if (serverConfig().redis) {
      // Redis adapter is added together with the Upstash integration.
      throw new Error("Redis store is configured but not implemented yet");
    }
    globalStore.__taStore = new MemoryStore();
  }
  return globalStore.__taStore;
}

export const storeIsDurable = () => paymentStore().durable;
