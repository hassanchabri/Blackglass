Deno.serve((request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  return new Response(JSON.stringify({
    error: 'Scheduled scans are paused until the secure scanner egress proxy is deployed.',
    code: 'SCANNER_EGRESS_NOT_READY',
  }), {
    status: 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
});
