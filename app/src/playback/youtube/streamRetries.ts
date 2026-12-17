/** SABR must rebuild its request body after a failure; direct URLs can be retried. */
export function streamRetryParameters(sabr: boolean) {
  return sabr
    ? { maxAttempts: 1, baseDelay: 1000, backoffFactor: 1, fuzzFactor: .5, timeout: 30_000, stallTimeout: 15_000, connectionTimeout: 10_000 }
    : { maxAttempts: 3, baseDelay: 250, backoffFactor: 2, fuzzFactor: .25, timeout: 15_000, stallTimeout: 5_000, connectionTimeout: 5_000 };
}
