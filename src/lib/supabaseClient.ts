import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import {
  buildUpgradeInsertPayload,
  mapUpgradeError,
  type UpgradeRequestRecord,
} from './upiUpgrade';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || "https://xpcboxjsknfanwvxdugw.supabase.co";
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || "sb_publishable_J-Y8GwS6X2CEaTlT88CA_w_i0uuxQTc";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

const LOCAL_REQUESTS_KEY = 'medivault_web_pro_upgrade_requests_v1';

function readLocalRequests(): UpgradeRequestRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UpgradeRequestRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalRequests(records: UpgradeRequestRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_REQUESTS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export interface UpgradeStatusSnapshot {
  session: Session | null;
  isPro: boolean;
  latestRequest: UpgradeRequestRecord | null;
}

const PRO_CACHE_KEY = "medivault_web_pro_active_emails_v1";

function readCachedProEmails(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PRO_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setCachedProEmail(email: string, active: boolean): void {
  if (typeof window === "undefined" || !email) return;
  const normalized = email.trim().toLowerCase();
  try {
    const existing = new Set(readCachedProEmails());
    if (active) existing.add(normalized);
    else existing.delete(normalized);
    window.localStorage.setItem(PRO_CACHE_KEY, JSON.stringify([...existing]));
  } catch {}
}

export function isCachedProEmail(email?: string): boolean {
  if (!email) return false;
  return readCachedProEmails().includes(email.trim().toLowerCase());
}

export async function fetchUpgradeStatus(fallbackEmail?: string): Promise<UpgradeStatusSnapshot> {
  const normalizedEmail = fallbackEmail?.trim().toLowerCase() ?? "";

  if (supabase) {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData?.session ?? null;
      const cloudUser = session?.user ?? null;
      const effectiveEmail = (cloudUser?.email ?? normalizedEmail).trim().toLowerCase();

      let isPro = cloudUser?.user_metadata?.is_pro === true || isCachedProEmail(effectiveEmail);
      let latestRequest: UpgradeRequestRecord | null = null;
      let list: UpgradeRequestRecord[] = [];

      if (cloudUser) {
        const { data: rows } = await supabase
          .from("pro_upgrade_requests")
          .select("id, user_id, email, amount, utr_number, status, created_at")
          .eq("user_id", cloudUser.id)
          .order("created_at", { ascending: false })
          .limit(10);
        if (rows) list = rows as UpgradeRequestRecord[];
      }

      if (list.length === 0 && effectiveEmail) {
        const { data: emailRows } = await supabase
          .from("pro_upgrade_requests")
          .select("id, user_id, email, amount, utr_number, status, created_at")
          .ilike("email", effectiveEmail)
          .order("created_at", { ascending: false })
          .limit(10);
        if (emailRows) list = emailRows as UpgradeRequestRecord[];
      }

      const approvedRow = list.find((row) => row.status === "approved");
      if (approvedRow) {
        isPro = true;
        latestRequest = approvedRow;
        if (effectiveEmail) setCachedProEmail(effectiveEmail, true);
      } else {
        latestRequest = list[0] ?? null;
      }

      return { session, isPro, latestRequest };
    } catch {
      return {
        session: null,
        isPro: isCachedProEmail(normalizedEmail),
        latestRequest: null,
      };
    }
  }

  // Local fallback when Supabase env vars are not configured in preview
  const records = readLocalRequests();
  const normalizedEmail = fallbackEmail?.trim().toLowerCase() ?? '';
  const scoped = normalizedEmail
    ? records.filter((r) => r.email.toLowerCase() === normalizedEmail)
    : records;
  const approvedRow = scoped.find((r) => r.status === 'approved');

  return {
    session: null,
    isPro: Boolean(approvedRow),
    latestRequest: approvedRow ?? scoped[0] ?? null,
  };
}

export async function submitProUpgradeRequest(input: {
  session: Session | null;
  email: string;
  utr: string;
}): Promise<{
  record: UpgradeRequestRecord | null;
  error: string | null;
}> {
  const payload = buildUpgradeInsertPayload({
    userId: input.session?.user?.id ?? null,
    email: input.email,
    utr: input.utr,
  });

  if (supabase) {
    const { data, error } = await supabase
      .from('pro_upgrade_requests')
      .insert(payload)
      .select('id, user_id, email, amount, utr_number, status, created_at')
      .maybeSingle();

    if (error) {
      return { record: null, error: mapUpgradeError(error) };
    }

    const record: UpgradeRequestRecord = (data as UpgradeRequestRecord | null) ?? {
      id: `req_${Date.now()}`,
      ...payload,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    return { record, error: null };
  }

  // Local fallback enforcing identical duplicate UTR (`23505`) semantics
  const existing = readLocalRequests();
  const duplicate = existing.some((r) => r.utr_number === payload.utr_number);
  if (duplicate) {
    return {
      record: null,
      error: mapUpgradeError({ code: '23505', message: 'duplicate key value' }),
    };
  }

  const created: UpgradeRequestRecord = {
    id: `local_${Date.now()}`,
    ...payload,
    status: 'pending',
    created_at: new Date().toISOString(),
  };
  writeLocalRequests([created, ...existing]);
  return { record: created, error: null };
}
