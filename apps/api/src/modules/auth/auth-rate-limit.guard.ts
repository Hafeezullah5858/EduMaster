import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { createHmac } from 'crypto';
type Bucket = { count: number; resetAt: number };
type LoginRequest = { method: string; path: string; ip?: string; socket?: { remoteAddress?: string }; body?: Record<string, unknown> };
type LoginResponse = { setHeader(name: string, value: string): void };

@Injectable()
export class AuthRateLimitGuard {
  private readonly buckets = new Map<string, Bucket>();
  private readonly windowMs = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 60_000);
  private readonly maxEntries = 10_000;

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const req = http.getRequest<LoginRequest>();
    const res = http.getResponse<LoginResponse>();
    const path = `${req.method} ${req.path}`;
    const policies: Record<string, number> = {
      'POST /api/v1/auth/register-school': 5,
      'POST /api/v1/auth/login': 10,
      'POST /api/v1/auth/portal/login': 12,
      'POST /api/v1/auth/reset-password': 5,
      'POST /api/v1/auth/accept-school-admin-invitation': 5,
    };
    const limit = policies[path];
    if (!limit) return true;

    const now = Date.now();
    const ip = (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
    const rawIdentity = String(req.body?.email ?? req.body?.identifier ?? 'unknown').trim().toLowerCase().slice(0, 256);
    const secret = process.env.AUTH_RATE_LIMIT_HMAC_SECRET || process.env.JWT_ACCESS_SECRET || '';
    const identity = createHmac('sha256', secret).update(rawIdentity).digest('hex');
    const key = `${path}|${ip}|${identity}`;
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      if (this.buckets.size >= this.maxEntries) {
        for (const [entryKey, entry] of this.buckets) if (entry.resetAt <= now) this.buckets.delete(entryKey);
        if (this.buckets.size >= this.maxEntries) this.buckets.clear();
      }
      bucket = { count: 0, resetAt: now + this.windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      throw new HttpException({ statusCode: 429, message: 'Too many authentication attempts. Try again later.', retryAfter }, HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }
}
