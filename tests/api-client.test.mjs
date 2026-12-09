import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// Load the real client and configuration without loading native SecureStore in Node.
const origin = 'http://192.168.1.20:8001';
process.env.EXPO_PUBLIC_API_BASE_URL = origin;
process.env.EXPO_PUBLIC_APP_ENV = 'development';
globalThis.__DEV__ = true;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/constants/config') {
      return { url: new URL('../src/constants/config.ts', import.meta.url).href, shortCircuit: true };
    }
    if (specifier === '@/services/api/tokenStorage' || specifier === '@/services/api/professionalTokenStorage') {
      return {
        url: 'data:text/javascript,export const getAuthToken = async () => "customer-token"; export const getProfessionalAuthToken = async () => "professional-token";',
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { apiRequest } = await import('../src/services/api/client.ts');

test('successful tools response uses the LAN origin and exactly one version prefix', async (t) => {
  const payload = { status: 'success', tools: [{ id: 1 }] };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(payload));
  for (const path of ['/tools', '/api/v1/tools']) {
    assert.deepEqual(await apiRequest({ path, auth: false }), { ok: true, status: 200, data: payload });
  }
  assert.deepEqual(fetch.mock.calls.map(({ arguments: [url] }) => url), [
    `${origin}/api/v1/tools`,
    `${origin}/api/v1/tools`,
  ]);
});

test('public availability and authenticated requests keep their routes and guards', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'success' }));
  await apiRequest({ path: '/professional/4/availability', mode: 'public', auth: false });
  await apiRequest({ path: '/me' });
  await apiRequest({ path: '/professional/me', authRole: 'professional' });
  assert.deepEqual(fetch.mock.calls.map(({ arguments: [url, options] }) => [url, options.headers.Authorization]), [
    [`${origin}/api/professional/4/availability`, undefined],
    [`${origin}/api/v1/me`, 'Bearer customer-token'],
    [`${origin}/api/v1/professional/me`, 'Bearer professional-token'],
  ]);
});

test('HTTP and malformed responses are not classified as an unreachable backend', async (t) => {
  const responses = [
    Response.json({ message: 'Unauthenticated.' }, { status: 401 }),
    new Response('<html>Wrong server</html>', { status: 502 }),
    new Response('{', { headers: { 'Content-Type': 'application/json' } }),
    new Response('<html>Not JSON</html>', { status: 200 }),
  ];
  t.mock.method(globalThis, 'fetch', async () => responses.shift());
  const request = () => apiRequest({ path: '/tools', auth: false });
  assert.deepEqual(await request(), { ok: false, status: 401, error: { message: 'Unauthenticated.' } });
  for (const [status, reason] of [[502, /non-JSON/], [200, /Invalid JSON/], [200, /non-JSON/]]) {
    const result = await request();
    assert.equal(result.ok, false);
    assert.equal(result.status, status);
    assert.match(result.error.message, reason);
  }
});

test('network diagnostics omit query strings, identifiers, credentials and payloads', async (t) => {
  const log = t.mock.method(console, 'info', () => {});
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Network request failed'); });
  const result = await apiRequest({ method: 'POST', path: '/bookings/123?token=secret', body: { password: 'secret' } });
  assert.equal(result.status, 0);
  const lastLog = log.mock.calls.at(-1).arguments[1];
  assert.deepEqual(lastLog, {
    baseUrl: origin,
    method: 'POST',
    endpoint: `${origin}/api/v1/bookings/[redacted]`,
    status: 0,
    reason: 'Network request failed',
  });
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map((call) => call.arguments)), /secret|customer-token|password/);
});

test('timeouts distinguish no response from a stalled response body', async (t) => {
  const makeAbortable = (signal) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  t.mock.method(globalThis, 'fetch', async (url, { signal }) =>
    url.endsWith('/tools')
      ? makeAbortable(signal)
      : { ok: true, status: 200, headers: new Headers({ 'Content-Type': 'application/json' }), json: () => makeAbortable(signal) },
  );
  const options = { auth: false, timeoutMs: 5 };
  assert.equal((await apiRequest({ ...options, path: '/tools' })).status, 0);
  const result = await apiRequest({ ...options, path: '/experts' });
  assert.equal(result.ok, false);
  assert.equal(result.status, 200);
  assert.match(result.error.message, /response timed out/);
});
