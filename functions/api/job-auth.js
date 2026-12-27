// يتحقق أن الطلب صادر من مهمة GitHub Actions في مستودع الموقع (هوية OIDC موقّعة من GitHub، بلا أي مفتاح سري).
const ISS = 'https://token.actions.githubusercontent.com';
const AUD = 'https://cesar-alcham.com';
const REPO = 'caysaralsham/cesaralsham';

const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const part = s => JSON.parse(new TextDecoder().decode(bytes(s)));

export async function verifyJob(request) {
  try {
    const [h, p, sig] = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').split('.');
    if (!sig) return false;
    const head = part(h), c = part(p), now = Date.now() / 1000;
    if (head.alg !== 'RS256' || c.iss !== ISS || c.aud !== AUD || c.repository !== REPO || c.ref !== 'refs/heads/main') return false;
    if (!(c.exp > now - 30) || (c.nbf && c.nbf > now + 60)) return false;
    const jwks = await (await fetch(ISS + '/.well-known/jwks', { cf: { cacheTtl: 3600, cacheEverything: true } })).json();
    const k = (jwks.keys || []).find(x => x.kid === head.kid);
    if (!k) return false;
    const key = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes(sig), new TextEncoder().encode(h + '.' + p));
  } catch (e) { return false; }
}
