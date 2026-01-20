import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

/**
 * Parse a Set-Cookie header string into its components
 */
function parseCookie(cookieString: string): {
  name: string;
  value: string;
  options: {
    maxAge?: number;
    expires?: Date;
    httpOnly?: boolean;
    secure?: boolean;
    path?: string;
    domain?: string;
    sameSite?: 'strict' | 'lax' | 'none';
  };
} {
  const parts = cookieString.split(';').map(p => p.trim());
  const [nameValue, ...attributes] = parts;
  const [name, ...valueParts] = nameValue.split('=');
  const value = valueParts.join('='); // Handle values that contain '='

  const options: {
    maxAge?: number;
    expires?: Date;
    httpOnly?: boolean;
    secure?: boolean;
    path?: string;
    domain?: string;
    sameSite?: 'strict' | 'lax' | 'none';
  } = {};

  for (const attr of attributes) {
    const lowerAttr = attr.toLowerCase();
    
    if (lowerAttr === 'httponly') {
      options.httpOnly = true;
    } else if (lowerAttr === 'secure') {
      options.secure = true;
    } else if (lowerAttr.startsWith('max-age=')) {
      options.maxAge = parseInt(attr.split('=')[1], 10);
    } else if (lowerAttr.startsWith('expires=')) {
      options.expires = new Date(attr.substring(8));
    } else if (lowerAttr.startsWith('path=')) {
      options.path = attr.substring(5);
    } else if (lowerAttr.startsWith('domain=')) {
      options.domain = attr.substring(7);
    } else if (lowerAttr.startsWith('samesite=')) {
      const sameSiteValue = attr.substring(9).toLowerCase();
      if (sameSiteValue === 'strict' || sameSiteValue === 'lax' || sameSiteValue === 'none') {
        options.sameSite = sameSiteValue;
      }
    }
  }

  return { name, value, options };
}

async function proxyRequest(request: NextRequest) {
  const url = new URL(request.url);
  const backendUrl = `${BACKEND_URL}${url.pathname}${url.search}`;

  // Get the request body if present
  let body: string | undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    try {
      body = await request.text();
    } catch {
      body = undefined;
    }
  }

  // Forward cookies from the browser request to the backend
  const cookieHeader = request.headers.get('cookie');

  // Build headers to forward
  const headers: HeadersInit = {
    'Content-Type': request.headers.get('content-type') || 'application/json',
  };
  
  if (cookieHeader) {
    headers['Cookie'] = cookieHeader;
  }

  // Forward X-Forwarded headers for proper IP detection
  const forwardedFor = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip');
  if (forwardedFor) {
    headers['X-Forwarded-For'] = forwardedFor;
  }

  // Make the request to the backend
  const response = await fetch(backendUrl, {
    method: request.method,
    headers,
    body: body || undefined,
    redirect: 'manual',
  });

  // Get the response data
  const data = await response.text();

  // Create the response
  const nextResponse = new NextResponse(data, {
    status: response.status,
    statusText: response.statusText,
  });

  // Copy content-type header
  const contentType = response.headers.get('content-type');
  if (contentType) {
    nextResponse.headers.set('Content-Type', contentType);
  }

  // Forward ALL Set-Cookie headers from the backend to the browser
  const setCookieHeaders = response.headers.getSetCookie();
  
  if (setCookieHeaders && setCookieHeaders.length > 0) {
    // Get the cookies store to set cookies properly
    const cookieStore = await cookies();
    
    for (const cookieString of setCookieHeaders) {
      
      const { name, value, options } = parseCookie(cookieString);
      
      // Override path to / so cookies work across the app
      options.path = '/';
      
      // In development, don't require secure flag
      if (process.env.NODE_ENV !== 'production') {
        options.secure = false;
      }
      
      // Use the cookies() API to set the cookie
      cookieStore.set(name, value, options);
    }
  }

  return nextResponse;
}

export async function GET(request: NextRequest) {
  return proxyRequest(request);
}

export async function POST(request: NextRequest) {
  return proxyRequest(request);
}

export async function PUT(request: NextRequest) {
  return proxyRequest(request);
}

export async function PATCH(request: NextRequest) {
  return proxyRequest(request);
}

export async function DELETE(request: NextRequest) {
  return proxyRequest(request);
}
