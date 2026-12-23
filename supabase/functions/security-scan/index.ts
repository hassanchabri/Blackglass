const corsHeaders = (request: Request): HeadersInit => {
  const origin = request.headers.get('origin') ?? '';
  const configured = Deno.env.get('APP_URL') ?? '';
  let allowed = '';
  try { allowed = new URL(configured).origin; } catch { /* No browser origin is trusted until configured. */ }
  const headers: Record<string, string> = {
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };
  if (origin && origin === allowed) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
};

Deno.serve((request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed.' }), { status: 405, headers: corsHeaders(request) });
  }
  return new Response(JSON.stringify({
    error: 'Scanning is temporarily unavailable. BLACKGLASS will enable assessments after the network egress proxy enforces DNS pinning and private-address protections.',
    code: 'SCANNER_EGRESS_NOT_READY',
  }), { status: 503, headers: corsHeaders(request) });
});
