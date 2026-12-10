export {};

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const PRO_PLAN_AMOUNT_PAISE = 29900;
const ALLOWED_CURRENCY = 'INR';

interface CreateOrderRequest {
  amountInPaise?: unknown;
  currency?: unknown;
  receipt?: unknown;
}

interface AuthenticatedUser {
  id: string;
  email?: string;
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
    const data = (await res.json()) as { id?: string; email?: string };
    if (typeof data.id !== 'string' || !data.id) return null;
    return { id: data.id, email: data.email };
  } catch {
    return null;
  }
}

function sanitizeReceipt(rawReceipt: unknown, userId: string): string {
  if (typeof rawReceipt === 'string') {
    const cleaned = rawReceipt.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (cleaned.length > 0) return cleaned;
  }
  const shortUser = userId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10);
  return `mv_${shortUser}_${Date.now()}`.slice(0, 40);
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
    return jsonResponse(req, { error: 'Please sign in to upgrade to MediVault Pro.' }, 401);
  }

  const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID');
  const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  if (!razorpayKeyId || !razorpayKeySecret) {
    return jsonResponse(req, { error: 'Payment gateway is not configured on the server.' }, 500);
  }

  let payload: CreateOrderRequest = {};
  try {
    payload = (await req.json()) as CreateOrderRequest;
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON request body.' }, 400);
  }

  const requestedAmount =
    payload.amountInPaise === undefined ? PRO_PLAN_AMOUNT_PAISE : Number(payload.amountInPaise);
  if (!Number.isInteger(requestedAmount) || requestedAmount !== PRO_PLAN_AMOUNT_PAISE) {
    return jsonResponse(
      req,
      { error: `Invalid order amount. MediVault Pro costs ₹${PRO_PLAN_AMOUNT_PAISE / 100}.` },
      400
    );
  }

  const currency =
    typeof payload.currency === 'string' && payload.currency.trim()
      ? payload.currency.trim().toUpperCase()
      : ALLOWED_CURRENCY;
  if (currency !== ALLOWED_CURRENCY) {
    return jsonResponse(req, { error: 'Unsupported currency. Only INR is supported.' }, 400);
  }

  const receipt = sanitizeReceipt(payload.receipt, user.id);

  try {
    const basicAuth = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
    const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: PRO_PLAN_AMOUNT_PAISE,
        currency: ALLOWED_CURRENCY,
        receipt,
        notes: {
          supabase_user_id: user.id,
          plan: 'medivault_pro',
        },
      }),
    });

    const orderData = (await orderRes.json().catch(() => ({}))) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string; reason?: string };
    };

    if (!orderRes.ok || !orderData.id) {
      const errorMessage =
        orderData.error?.description ??
        orderData.error?.reason ??
        'Unable to create Razorpay order.';
      return jsonResponse(
        req,
        { error: errorMessage },
        orderRes.status >= 400 && orderRes.status < 600 ? orderRes.status : 502
      );
    }

    return jsonResponse(req, {
      orderId: orderData.id,
      amount: orderData.amount ?? PRO_PLAN_AMOUNT_PAISE,
      currency: orderData.currency ?? ALLOWED_CURRENCY,
      keyId: razorpayKeyId,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected payment gateway error.';
    return jsonResponse(req, { error: message }, 500);
  }
});
