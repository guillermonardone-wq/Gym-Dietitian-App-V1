import { NextRequest, NextResponse } from 'next/server';
import { getJwtSecret } from '@/lib/env';

const JWT_SECRET = getJwtSecret();

// Rate limiting: simple in-memory map for tracking attempts
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 5;

/**
 * Check and update rate limit for an IP address
 */
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return true;
  }

  entry.count++;
  if (entry.count > RATE_LIMIT_MAX_ATTEMPTS) {
    return false;
  }

  return true;
}

/**
 * Clean up old rate limit entries periodically
 */
function cleanupRateLimits() {
  const now = Date.now();
  for (const [ip, entry] of rateLimitMap.entries()) {
    if (now > entry.resetTime) {
      rateLimitMap.delete(ip);
    }
  }
}

/**
 * Security headers for all responses
 */
function addSecurityHeaders(response: NextResponse): NextResponse {
  // Content Security Policy
  response.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none';"
  );

  // HSTS - Strict-Transport-Security
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains; preload'
  );

  // X-Frame-Options
  response.headers.set('X-Frame-Options', 'DENY');

  // X-Content-Type-Options
  response.headers.set('X-Content-Type-Options', 'nosniff');

  // X-XSS-Protection
  response.headers.set('X-XSS-Protection', '1; mode=block');

  // Referrer-Policy
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Permissions-Policy
  response.headers.set(
    'Permissions-Policy',
    'geolocation=(), microphone=(), camera=(), payment=()'
  );

  return response;
}

/**
 * CORS configuration
 */
function getCORSHeaders(origin: string | null): Record<string, string> {
  const allowedOrigins = [
    'https://thegymdietitian.com',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
  ];

  const headers: Record<string, string> = {};

  if (origin && allowedOrigins.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, PATCH, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    headers['Access-Control-Max-Age'] = '86400';
  }

  return headers;
}

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

function decodeJson<T>(value: string): T | null {
  try {
    const decoded = new TextDecoder().decode(base64UrlToBytes(value));
    return JSON.parse(decoded) as T;
  } catch {
    return null;
  }
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false;
  }

  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left[index] ^ right[index];
  }

  return diff === 0;
}

/**
 * Validate HS256 JWT token in the Edge runtime.
 */
async function validateToken(
  token: string
): Promise<{ valid: boolean; payload?: Record<string, unknown> }> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { valid: false };
    }

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const header = decodeJson<{ alg?: string; typ?: string }>(encodedHeader);
    const payload = decodeJson<Record<string, unknown>>(encodedPayload);

    if (!header || !payload || header.alg !== 'HS256') {
      return { valid: false };
    }

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(JWT_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const signed = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`)
    );

    const expectedSignature = new Uint8Array(signed);
    const actualSignature = base64UrlToBytes(encodedSignature);

    if (!constantTimeEqual(expectedSignature, actualSignature)) {
      return { valid: false };
    }

    const exp = payload.exp;
    if (typeof exp === 'number' && exp <= Math.floor(Date.now() / 1000)) {
      return { valid: false };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false };
  }
}

/**
 * Extract IP address from request
 */
function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const real = request.headers.get('x-real-ip');
  return forwarded?.split(',')[0].trim() || real || 'unknown';
}

function matchesPath(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

function extractToken(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }

  return request.cookies.get('accessToken')?.value || null;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const method = request.method;
  const origin = request.headers.get('origin');
  const clientIP = getClientIP(request);

  // Cleanup rate limits periodically
  if (Math.random() < 0.01) {
    cleanupRateLimits();
  }

  const publicAuthRoutes = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/refresh',
    '/api/auth/logout',
    '/api/welcome/accept',
  ];
  const publicExactRoutes = [
    '/api/health',
    '/signin',
    '/signup',
    '/',
    '/about',
    '/pricing',
  ];
  const publicRoutePrefixes = ['/tools', '/welcome'];
  const protectedPagePrefixes = ['/dashboard', '/admin', '/guides', '/intake'];

  const isPublicRoute =
    publicAuthRoutes.includes(pathname) ||
    publicExactRoutes.includes(pathname) ||
    publicRoutePrefixes.some((route) => matchesPath(pathname, route));

  const isProtectedApiRoute = pathname.startsWith('/api') && !isPublicRoute;
  const isProtectedPageRoute = protectedPagePrefixes.some((route) =>
    matchesPath(pathname, route)
  );
  const isProtected = isProtectedApiRoute || isProtectedPageRoute;

  // Initialize response
  let response = NextResponse.next();

  // Handle CORS preflight
  if (method === 'OPTIONS') {
    response = new NextResponse(null, { status: 200 });
  }

  // Add CORS headers
  const corsHeaders = getCORSHeaders(origin);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  // Add security headers
  response = addSecurityHeaders(response);

  // Add rate limit headers
  response.headers.set('X-RateLimit-Limit', RATE_LIMIT_MAX_ATTEMPTS.toString());
  const entry = rateLimitMap.get(clientIP);
  if (entry) {
    response.headers.set('X-RateLimit-Remaining', Math.max(0, RATE_LIMIT_MAX_ATTEMPTS - entry.count).toString());
  } else {
    response.headers.set('X-RateLimit-Remaining', RATE_LIMIT_MAX_ATTEMPTS.toString());
  }

  // Authentication check for protected routes
  if (isProtected) {
    const token = extractToken(request);

    if (!token) {
      if (pathname.startsWith('/api')) {
        return new NextResponse(
          JSON.stringify({ error: 'Unauthorized', code: 'UNAUTHORIZED' }),
          { status: 401, headers: corsHeaders }
        );
      }
      return NextResponse.redirect(new URL('/signin', request.url));
    }

    // Validate token
    const { valid, payload } = await validateToken(token);
    if (!valid) {
      if (pathname.startsWith('/api')) {
        return new NextResponse(
          JSON.stringify({ error: 'Unauthorized', code: 'UNAUTHORIZED' }),
          { status: 401, headers: corsHeaders }
        );
      }
      return NextResponse.redirect(new URL('/signin', request.url));
    }

    const userId =
      typeof payload?.userId === 'string' ? payload.userId : null;
    const userRole =
      typeof payload?.role === 'string' ? payload.role : null;
    const userEmail =
      typeof payload?.email === 'string' ? payload.email : null;

    if (!userId || !userRole || !userEmail) {
      if (pathname.startsWith('/api')) {
        return new NextResponse(
          JSON.stringify({ error: 'Unauthorized', code: 'UNAUTHORIZED' }),
          { status: 401, headers: corsHeaders }
        );
      }
      return NextResponse.redirect(new URL('/signin', request.url));
    }

    // Set user info in headers for downstream use
    const headers = new Headers(request.headers);
    headers.set('X-User-ID', userId);
    headers.set('X-User-Role', userRole);
    headers.set('X-User-Email', userEmail);

    response = NextResponse.next({ request: { headers } });

    // Re-apply security headers and CORS
    response = addSecurityHeaders(response);
    Object.entries(corsHeaders).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
  }

  // Rate limit for auth endpoints
  if (publicAuthRoutes.includes(pathname) && (method === 'POST' || method === 'PUT')) {
    if (!checkRateLimit(clientIP)) {
      response = new NextResponse(
        JSON.stringify({
          error: 'Too many requests',
          code: 'RATE_LIMIT_EXCEEDED',
        }),
        { status: 429, headers: corsHeaders }
      );
      response = addSecurityHeaders(response);
      return response;
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Match all paths except static files and next internals
    '/((?!_next/static|_next/image|favicon.ico|public|images).*)',
  ],
};
