/**
 * HTTP response, CORS, and authorization helpers for Supabase Edge Functions.
 */

export function buildCorsHeaders(req) {
  const origin = req.headers.get('origin') || '';
  const allowedRaw = Deno.env.get('ALLOWED_ORIGINS') || '';
  const allowedList = allowedRaw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  let allowOrigin = '*';
  if (allowedList.length > 0) {
    allowOrigin = allowedList.includes(origin) ? origin : allowedList[0];
  } else if (origin) {
    allowOrigin = origin;
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-razorpay-signature, x-razorpay-event-id',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin',
  };
}

export function jsonResponse(req, status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function handleCorsPreflight(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req) });
  }
  return null;
}

/**
 * Resolves authenticated user from Authorization Bearer token (if provided).
 * Returns null if unauthenticated (guest). Never throws on missing token.
 */
export async function getOptionalUser(req, supabaseAdmin) {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

/**
 * Ensures caller is an authenticated, active administrator.
 */
export async function requireAdminUser(req, supabaseAdmin) {
  const user = await getOptionalUser(req, supabaseAdmin);
  if (!user) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }

  const jwtRole = user.app_metadata?.role;
  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('id, role, is_active, full_name, email')
    .eq('id', user.id)
    .maybeSingle();

  const isAdmin = (jwtRole === 'admin' && (!profile || profile.is_active !== false))
    || (!error && profile && profile.role === 'admin' && profile.is_active === true);

  if (!isAdmin) {
    return { ok: false, status: 403, error: 'Administrator permission required.' };
  }

  return { ok: true, user, profile };
}

/**
 * Builds Razorpay Basic Auth header using server-only environment secrets.
 */
export function getRazorpayAuthConfig() {
  const keyId = Deno.env.get('RAZORPAY_KEY_ID');
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) {
    throw new Error('Razorpay API credentials are not configured on the server.');
  }
  const basic = btoa(`${keyId}:${keySecret}`);
  return {
    keyId,
    keySecret,
    authHeader: `Basic ${basic}`,
  };
}
