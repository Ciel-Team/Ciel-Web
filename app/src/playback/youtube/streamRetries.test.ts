import { describe, expect, it } from 'vitest';
import { streamRetryParameters } from './streamRetries';

describe('stream retries', () => {
  it('retries direct and addon requests promptly but rebuilds SABR requests', () => {
    expect(streamRetryParameters(false).maxAttempts).toBeGreaterThan(1);
    expect(streamRetryParameters(false).baseDelay).toBeLessThan(1000);
    expect(streamRetryParameters(true).maxAttempts).toBe(1);
  });
});
