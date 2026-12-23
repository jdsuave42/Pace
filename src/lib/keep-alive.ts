import { after } from "next/server";
import { settleBackground } from "./cache";

/**
 * Let refreshes a request started finish after the response is sent. On Vercel this keeps the
 * function alive for up to maxMs instead of freezing the work halfway.
 */
export function finishInBackground(maxMs = 25_000): void {
  try {
    after(() => settleBackground(maxMs));
  } catch {
    // Called outside a request, such as in a test. Nothing to keep alive.
  }
}
