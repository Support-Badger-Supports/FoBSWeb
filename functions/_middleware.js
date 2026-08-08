// PATH B ONLY (Cloudflare Pages hosting) — real server-side password gate.
// Ignored by GitHub Pages. If you host on Cloudflare Pages, this makes the
// WHOLE site require a password while the STAGING_PASSWORD environment
// variable is set in the Pages project. Delete that variable to go public.
export async function onRequest(context) {
  const { request, env, next } = context;
  const pass = env.STAGING_PASSWORD;
  if (!pass) return next();
  const auth = request.headers.get('Authorization') || '';
  if (auth === 'Basic ' + btoa('friends:' + pass)) return next();
  return new Response('This site is not public yet. Enter the password to continue.', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="supportbadgers.org preview"', 'Cache-Control': 'no-store' },
  });
}
