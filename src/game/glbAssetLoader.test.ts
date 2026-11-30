import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidGlbBuffer,
  resolveModelCandidateUrls,
  fetchGlbBufferWithRetry,
} from './glbAssetLoader';

function makeFakeGlbBuffer(byteLength = 32): ArrayBuffer {
  const buf = new ArrayBuffer(byteLength);
  const view = new DataView(buf);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, byteLength, true);
  return buf;
}

test('isValidGlbBuffer accepts valid GLB header and rejects HTML/truncated payloads', () => {
  assert.equal(isValidGlbBuffer(makeFakeGlbBuffer(64)), true);
  assert.equal(isValidGlbBuffer(new ArrayBuffer(4)), false);

  const html = new TextEncoder().encode('<!doctype html><html>404</html>').buffer;
  assert.equal(isValidGlbBuffer(html), false);

  // Declared length larger than received bytes (truncated stream)
  const truncated = makeFakeGlbBuffer(64);
  new DataView(truncated).setUint32(8, 1024, true);
  assert.equal(isValidGlbBuffer(truncated), false);
});

test('resolveModelCandidateUrls resolves base URL, document baseURI, and root fallback without duplicates', () => {
  const rootUrls = resolveModelCandidateUrls('models/ual_humanoid.glb', '/', 'https://example.app/');
  assert.deepEqual(rootUrls, ['/models/ual_humanoid.glb', 'https://example.app/models/ual_humanoid.glb']);

  const subUrls = resolveModelCandidateUrls(
    '/models/ual_humanoid.glb',
    '/preview/app/',
    'https://example.app/preview/app/index.html'
  );
  assert.deepEqual(subUrls, [
    '/preview/app/models/ual_humanoid.glb',
    'https://example.app/preview/app/models/ual_humanoid.glb',
    '/models/ual_humanoid.glb',
  ]);
});

test('fetchGlbBufferWithRetry recovers from transient "Load failed" fetch errors and XHR fallback', async () => {
  const validGlb = makeFakeGlbBuffer(48);
  let fetchCalls = 0;

  const res = await fetchGlbBufferWithRetry(['/models/ual_humanoid.glb'], {
    maxAttempts: 3,
    baseDelayMs: 1,
    sleepImpl: async () => {},
    xhrFallback: async () => {
      throw new Error('XHR unavailable');
    },
    fetchImpl: (async () => {
      fetchCalls++;
      if (fetchCalls < 2) {
        throw new TypeError('Load failed');
      }
      return new Response(validGlb, { status: 200 });
    }) as typeof fetch,
  });

  assert.equal(fetchCalls, 2);
  assert.equal(res.byteLength, 48);

  // Also recovers via XHR fallback when fetch always fails with Safari "Load failed"
  let xhrCalls = 0;
  const xhrRes = await fetchGlbBufferWithRetry(['/models/ual_humanoid.glb'], {
    maxAttempts: 2,
    baseDelayMs: 1,
    sleepImpl: async () => {},
    fetchImpl: (async () => {
      throw new TypeError('Load failed');
    }) as typeof fetch,
    xhrFallback: async () => {
      xhrCalls++;
      return validGlb;
    },
  });

  assert.equal(xhrCalls, 1);
  assert.equal(xhrRes.byteLength, 48);
});
