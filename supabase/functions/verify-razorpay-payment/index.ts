export {};

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const PRO_PLAN_AMOUNT_PAISE = 29900;
const ALLOWED_CURRENCY = 'INR';
const ORDER_ID_REGEX = /^order_[A-Za-z0-9]{6,40}$/;
const PAYMENT_ID_REGEX = /^pay_[A-Za-z0-9]{6,40}$/;
const HEX_SIG_REGEX = /^[a-fA-F0-9]{64}$/;

interface VerifyPaymentRequest {
  razorpay_order_id?: unknown;
  razorpay_payment_id?: unknown;
  razorpay_signature?: unknown;
}

interface AuthenticatedUser {
  id: string;
  user_metadata?: Record<string, unknown>;
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResponse(
  req: Request,
  body: Record<string, unknown>,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });
}

async function getAuthenticatedUser(req: Request): Promise<AuthenticatedUser | null> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        apikey: supabaseAnonKey,
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id?: string;
      user_metadata?: Record<string, unknown>;
    };
    if (typeof data.id !== 'string' || !data.id) return null;
    return { id: data.id, user_metadata: data.user_metadata ?? {} };
  } catch {
    return null;
  }
}

async function computeHmacSha256Hex(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message));
  const bytes = new Uint8Array(signatureBuffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed.' }, 405);
  }

  const user = await getAuthenticatedUser(req);
  if (!user) {
    return jsonResponse(req, { error: 'Please sign in to verify your payment.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID');
  const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET');

  if (!supabaseUrl || !serviceRoleKey || !razorpayKeyId || !razorpayKeySecret) {
    return jsonResponse(req, { error: 'Payment verification is not configured on the server.' }, 500);
  }

  let payload: VerifyPaymentRequest;
  try {
    payload = (await req.json()) as VerifyPaymentRequest;
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON request body.' }, 400);
  }

  const orderId =
    typeof payload.razorpay_order_id === 'string' ? payload.razorpay_order_id.trim() : '';
  const paymentId =
    typeof payload.razorpay_payment_id === 'string' ? payload.razorpay_payment_id.trim() : '';
  const signature =
    typeof payload.razorpay_signature === 'string' ? payload.razorpay_signature.trim() : '';

  if (!ORDER_ID_REGEX.test(orderId) || !PAYMENT_ID_REGEX.test(paymentId) || !HEX_SIG_REGEX.test(signature)) {
    return jsonResponse(req, { error: 'Missing or invalid Razorpay payment verification parameters.' }, 400);
  }

  try {
    const expectedSignature = await computeHmacSha256Hex(
      `${orderId}|${paymentId}`,
      razorpayKeySecret
    );

    if (!constantTimeEqual(expectedSignature, signature.toLowerCase())) {
      return jsonResponse(req, { error: 'Payment signature verification failed.' }, 400);
    }

    const basicAuth = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
    const orderRes = await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Basic ${basicAuth}`,
        },
      }
    );

    if (!orderRes.ok) {
      return jsonResponse(req, { error: 'Could not validate Razorpay order details.' }, 502);
    }

    const orderData = (await orderRes.json()) as {
      amount?: number;
      currency?: string;
      notes?: { supabase_user_id?: string };
    };

    if (
      orderData.amount !== PRO_PLAN_AMOUNT_PAISE ||
      orderData.currency !== ALLOWED_CURRENCY ||
      (orderData.notes?.supabase_user_id && orderData.notes.supabase_user_id !== user.id)
    ) {
      return jsonResponse(req, { error: 'Order details do not match this upgrade request.' }, 403);
    }

    const proActivatedAt = new Date().toISOString();
    const updatedMetadata = {
      ...(user.user_metadata ?? {}),
      is_pro: true,
      pro_activated_at: proActivatedAt,
      razorpay_payment_id: paymentId,
      razorpay_order_id: orderId,
    };

    const adminRes = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user.id)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${serviceRoleKey}`,
          apikey: serviceRoleKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_metadata: updatedMetadata,
        }),
      }
    );

    if (!adminRes.ok) {
      const adminErr = (await adminRes.json().catch(() => ({}))) as { msg?: string; message?: string };
      const message = adminErr.msg ?? adminErr.message ?? 'Failed to activate MediVault Pro on your account.';
      return jsonResponse(req, { error: message }, 502);
    }

    return jsonResponse(req, {
      success: true,
      verified: true,
      pro_activated_at: proActivatedAt,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected verification error.';
    return jsonResponse(req, { error: message }, 500);
  }
});
