import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-secret",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const expectedSecret = Deno.env.get("UPI_WEBHOOK_SECRET");
    const providedSecret = req.headers.get("x-webhook-secret");
    if (expectedSecret && providedSecret !== expectedSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized webhook secret" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { utr, amount } = await req.json();
    const cleanUtr = String(utr || "").replace(/\D/g, "");
    const numericAmount = Number(amount || 0);

    if (cleanUtr.length !== 12) {
      return new Response(JSON.stringify({ error: "Invalid 12-digit UTR" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (numericAmount < 199) {
      return new Response(JSON.stringify({ error: "Amount below 199" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // 1. Try approving any existing pending request with this UTR
    const { data, error } = await supabaseAdmin
      .from("pro_upgrade_requests")
      .update({ status: "approved" })
      .eq("utr_number", cleanUtr)
      .eq("status", "pending")
      .select("id, email, utr_number, status");

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message, code: error.code, details: error.details }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const approvedCount = data?.length ?? 0;

    // 2. Always store the verified UTR so late submissions auto-approve via trigger
    const { error: upsertError } = await supabaseAdmin
      .from("verified_upi_payments")
      .upsert(
        {
          utr_number: cleanUtr,
          amount: numericAmount,
          matched: approvedCount > 0,
        },
        { onConflict: "utr_number" }
      );

    if (upsertError) {
      return new Response(
        JSON.stringify({ error: upsertError.message, code: upsertError.code }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        storedForLateSubmit: true,
        approvedCount,
        records: data ?? [],
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const msg = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : String(err);
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
