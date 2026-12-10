declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_HTML_BYTES = 500_000;

interface SendReportRequest {
  recipientEmail?: unknown;
  patientName?: unknown;
  periodLabel?: unknown;
  reportHtml?: unknown;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function sanitizeHeaderValue(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeReportHtml(rawHtml: string): string {
  return rawHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

async function verifyAuthenticatedUser(req: Request): Promise<boolean> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) return true;

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return false;

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        apikey: supabaseAnonKey,
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const isAuthenticated = await verifyAuthenticatedUser(req);
  if (!isAuthenticated) {
    return jsonResponse({ error: 'Please sign in before sending a health report email.' }, 401);
  }

  let payload: SendReportRequest;
  try {
    payload = (await req.json()) as SendReportRequest;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const rawEmail = typeof payload.recipientEmail === 'string' ? payload.recipientEmail.trim() : '';
  if (!rawEmail || rawEmail.length > 254 || /[\r\n]/.test(rawEmail) || !EMAIL_REGEX.test(rawEmail)) {
    return jsonResponse({ error: 'Please provide a valid recipient email address.' }, 400);
  }

  const rawHtml = typeof payload.reportHtml === 'string' ? payload.reportHtml.trim() : '';
  if (!rawHtml) {
    return jsonResponse({ error: 'Report HTML content is required.' }, 400);
  }
  if (new TextEncoder().encode(rawHtml).length > MAX_HTML_BYTES) {
    return jsonResponse({ error: 'Report content exceeds the maximum allowed email size.' }, 413);
  }

  const brevoApiKey = Deno.env.get('BREVO_API_KEY');
  if (!brevoApiKey) {
    return jsonResponse({ error: 'BREVO_API_KEY is not configured on the server.' }, 500);
  }

  const patientName = sanitizeHeaderValue(payload.patientName, 'Patient', 100);
  const periodLabel = sanitizeHeaderValue(payload.periodLabel, 'Health History', 60);
  const safeHtml = sanitizeReportHtml(rawHtml);

  try {
    const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'MediVault Health', email: 'namandugar2006@gmail.com' },
        to: [{ email: rawEmail }],
        subject: `MediVault Health Summary — ${patientName} (${periodLabel})`,
        htmlContent: safeHtml,
      }),
    });

    const brevoData = (await brevoRes.json().catch(() => ({}))) as {
      messageId?: string;
      message?: string;
    };

    if (!brevoRes.ok) {
      return jsonResponse(
        { error: brevoData.message || 'Failed to send email via Brevo.' },
        brevoRes.status >= 400 && brevoRes.status < 600 ? brevoRes.status : 502
      );
    }

    return jsonResponse({
      success: true,
      id: brevoData.messageId ?? null,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected error while sending email.';
    return jsonResponse({ error: message }, 500);
  }
});
