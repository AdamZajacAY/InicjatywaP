import { describe, it, expect, beforeEach } from "vitest";
import { checkRateLimit, cleanupRateLimitStore } from "@/lib/rateLimit";

beforeEach(() => {
  cleanupRateLimitStore();
});

describe("checkRateLimit", () => {
  it("allows requests within limit", () => {
    const cfg = { limit: 3, windowMs: 60_000 };
    expect(checkRateLimit("test:1", cfg).allowed).toBe(true);
    expect(checkRateLimit("test:1", cfg).allowed).toBe(true);
    expect(checkRateLimit("test:1", cfg).allowed).toBe(true);
  });

  it("blocks requests over limit", () => {
    const cfg = { limit: 2, windowMs: 60_000 };
    checkRateLimit("test:2", cfg);
    checkRateLimit("test:2", cfg);
    const r = checkRateLimit("test:2", cfg);
    expect(r.allowed).toBe(false);
    expect(r.remaining).toBe(0);
  });

  it("decrements remaining correctly", () => {
    const cfg = { limit: 5, windowMs: 60_000 };
    const r = checkRateLimit("test:3", cfg);
    expect(r.remaining).toBe(4);
  });

  it("locks account after lockoutThreshold", () => {
    const cfg = { limit: 100, windowMs: 60_000, lockoutThreshold: 3, lockoutMs: 60_000 };
    checkRateLimit("test:4", cfg);
    checkRateLimit("test:4", cfg);
    const locked = checkRateLimit("test:4", cfg);
    expect(locked.locked).toBe(true);
    expect(locked.allowed).toBe(false);
    expect(locked.retryAfter).toBeGreaterThan(0);
  });

  it("returns retryAfter in seconds on block", () => {
    const cfg = { limit: 1, windowMs: 30_000 };
    checkRateLimit("test:5", cfg);
    const r = checkRateLimit("test:5", cfg);
    expect(r.retryAfter).toBeGreaterThan(0);
    expect(r.retryAfter).toBeLessThanOrEqual(30);
  });

  it("isolates keys from each other", () => {
    const cfg = { limit: 1, windowMs: 60_000 };
    checkRateLimit("keyA", cfg);
    const b = checkRateLimit("keyB", cfg);
    expect(b.allowed).toBe(true);
  });
});
