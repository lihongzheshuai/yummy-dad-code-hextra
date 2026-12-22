// Netlify Function: Server-side proxy for wiki.coderli.com view & tool-usage counts -> coderli-api
// Reads API_TOKEN / CODERLI_API_TOKEN strictly from Netlify environment variables (never exposed in client JS).

exports.handler = async function (event) {
  const method = (event.httpMethod || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    return { statusCode: 204, body: '' };
  }
  if (method !== 'GET' && method !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
  }

  let rawSlug = (event.queryStringParameters && event.queryStringParameters.slug) || '';
  if (!rawSlug && event.path) {
    rawSlug = event.path.replace(/^.*\/views\//, '');
  }
  rawSlug = rawSlug.replace(/^\/+|\/+$/g, '').trim();

  if (!rawSlug || !/^[a-zA-Z0-9._-]{1,120}$/.test(rawSlug)) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid slug' }),
    };
  }

  // Namespace wiki.coderli.com slugs so they never collide with www or invest slugs
  const slug = rawSlug.startsWith('wiki-') ? rawSlug : `wiki-${rawSlug}`;
  const apiBase = (process.env.API_BASE_URL || 'https://api.coderli.com').replace(/\/$/, '');
  const token = (
    process.env.API_TOKEN ||
    process.env.CODERLI_API_TOKEN ||
    process.env.NEXT_PUBLIC_API_TOKEN ||
    ''
  ).trim();

  if (!token) {
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
      body: JSON.stringify({ slug, views: null, configured: false }),
    };
  }

  const isReadOnly = method === 'GET';
  // Work around upstream Next.js GET route caching: forward read-only GET as POST with
  // the anti-refresh cookie `viewed_<slug>=true`, which reads the live DB count without incrementing.
  const upstreamMethod = 'POST';
  const headers = {
    'x-api-token': token,
    'Origin': 'https://wiki.coderli.com',
  };
  const incomingCookie = (event.headers && event.headers.cookie) || '';
  if (isReadOnly) {
    headers['Cookie'] = `viewed_${slug}=true`;
  } else if (slug === 'wiki-tools-uses-total') {
    // Allow total tool usage counter to increment across distinct tools within 30s (client already throttles per-tool)
    const filtered = incomingCookie
      .split(';')
      .map((c) => c.trim())
      .filter((c) => c && !c.startsWith(`viewed_${slug}=`))
      .join('; ');
    if (filtered) headers['Cookie'] = filtered;
  } else if (incomingCookie) {
    headers['Cookie'] = incomingCookie;
  }
  if (event.headers && event.headers['x-forwarded-for']) {
    headers['X-Forwarded-For'] = event.headers['x-forwarded-for'];
  }
  if (event.headers && event.headers['user-agent']) {
    headers['User-Agent'] = event.headers['user-agent'];
  }

  try {
    const upstream = await fetch(`${apiBase}/api/views/${encodeURIComponent(slug)}`, {
      method: upstreamMethod,
      headers,
    });
    const text = await upstream.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch (_) {
      data = {};
    }

    const isToolsMetric = slug.startsWith('wiki-tools-');
    const respHeaders = {
      'Content-Type': 'application/json',
      'Cache-Control': isReadOnly ? (isToolsMetric ? 'no-store' : 'public, max-age=15') : 'no-store',
    };
    const setCookie = !isReadOnly && slug !== 'wiki-tools-uses-total' ? upstream.headers.get('set-cookie') : null;
    if (setCookie) {
      respHeaders['Set-Cookie'] = setCookie.replace(/;\s*Domain=[^;]+/gi, '');
    }

    if (!upstream.ok) {
      return {
        statusCode: 200,
        headers: respHeaders,
        body: JSON.stringify({ slug, views: null, upstream_status: upstream.status }),
      };
    }

    return {
      statusCode: 200,
      headers: respHeaders,
      body: JSON.stringify({
        slug,
        views: typeof data.views === 'number' ? data.views : null,
      }),
    };
  } catch (err) {
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
      body: JSON.stringify({ slug, views: null, error: 'upstream_unreachable' }),
    };
  }
};
