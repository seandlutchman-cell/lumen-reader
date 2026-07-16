// Same-origin proxy for Project Gutenberg text files.
//
// The browser can't fetch these directly from gutenberg.org due to CORS —
// this function runs server-side (no CORS applies server-to-server),
// fetches the text, and hands it back from your own domain instead.
//
// Locked to Gutenberg's own hosts so this can't be abused as an open
// proxy for arbitrary URLs.
const ALLOWED_HOSTS = [
  'www.gutenberg.org',
  'gutenberg.org',
  'gutenberg.pglaf.org',
  'aleph.gutenberg.org',
];

exports.handler = async (event) => {
  const cors = { 'Access-Control-Allow-Origin': '*' };

  const rawUrl = event.queryStringParameters && event.queryStringParameters.url;
  if (!rawUrl) {
    return { statusCode: 400, headers: cors, body: 'Missing "url" query parameter.' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { statusCode: 400, headers: cors, body: 'Invalid URL.' };
  }

  const hostOk = ALLOWED_HOSTS.some(
    (h) => parsed.hostname === h || parsed.hostname.endsWith('.' + h)
  );
  if (!hostOk) {
    return { statusCode: 403, headers: cors, body: 'Only Project Gutenberg hosts are allowed.' };
  }

  try {
    const upstream = await fetch(parsed.toString());
    if (!upstream.ok) {
      return { statusCode: upstream.status, headers: cors, body: 'Upstream error fetching the book text.' };
    }
    const text = await upstream.text();
    return {
      statusCode: 200,
      headers: {
        ...cors,
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      },
      body: text,
    };
  } catch (err) {
    return { statusCode: 502, headers: cors, body: 'Fetch failed: ' + err.message };
  }
};
