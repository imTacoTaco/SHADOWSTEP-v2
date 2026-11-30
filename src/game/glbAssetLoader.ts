import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

const GLB_MAGIC_LE = 0x46546c67; // ASCII "glTF" in little-endian

/**
 * Checks whether an ArrayBuffer starts with a valid binary glTF (GLB) header
 * so HTML error pages / truncated proxy streams are rejected and retried cleanly.
 */
export function isValidGlbBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== GLB_MAGIC_LE) return false;
  const declaredLen = view.getUint32(8, true);
  return declaredLen > 12 && declaredLen <= buffer.byteLength;
}

/**
 * Builds ordered, deduplicated candidate URLs for a public GLB model path,
 * supporting both root deployments and subpath/iframe base URIs.
 */
export function resolveModelCandidateUrls(
  relativePath: string,
  baseUrl?: string,
  docBaseUri?: string
): string[] {
  const cleanRel = relativePath.replace(/^\/+/, '');
  const candidates: string[] = [];

  const pushUnique = (u: string | null | undefined) => {
    if (u && !candidates.includes(u)) {
      candidates.push(u);
    }
  };

  const normalizedBase =
    baseUrl ??
    ((typeof import.meta !== 'undefined' &&
      (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL) ||
      '/');
  const safeBase = normalizedBase.endsWith('/') ? normalizedBase : `${normalizedBase}/`;
  pushUnique(`${safeBase}${cleanRel}`);

  const resolvedBaseUri = docBaseUri ?? (typeof document !== 'undefined' ? document.baseURI : undefined);
  if (resolvedBaseUri) {
    try {
      pushUnique(new URL(cleanRel, resolvedBaseUri).toString());
    } catch {
      // Ignore invalid base URI in synthetic environments
    }
  }

  pushUnique(`/${cleanRel}`);
  return candidates;
}

function fetchViaXhr(url: string): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (typeof XMLHttpRequest === 'undefined') {
      reject(new Error('XMLHttpRequest unavailable'));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.responseType = 'arraybuffer';
    xhr.withCredentials = false;
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response instanceof ArrayBuffer) {
        resolve(xhr.response);
      } else {
        reject(new Error(`XHR HTTP ${xhr.status} for ${url}`));
      }
    };
    xhr.onerror = () => reject(new Error(`XHR network error for ${url}`));
    xhr.onabort = () => reject(new Error(`XHR aborted for ${url}`));
    xhr.send();
  });
}

export interface FetchGlbOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  fetchImpl?: typeof fetch;
  xhrFallback?: (url: string) => Promise<ArrayBuffer>;
  sleepImpl?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Resilient binary GLB fetcher with multi-URL fallback, exponential backoff retry,
 * GLB header validation, and XMLHttpRequest fallback for Safari/WebKit "Load failed" fetch drops.
 */
export async function fetchGlbBufferWithRetry(
  candidateUrls: string[],
  options: FetchGlbOptions = {}
): Promise<ArrayBuffer> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 4);
  const baseDelayMs = options.baseDelayMs ?? 250;
  const fetchFn = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const xhrFn = options.xhrFallback ?? fetchViaXhr;
  const sleep = options.sleepImpl ?? defaultSleep;

  let lastError: unknown = new Error('No GLB candidate URLs provided');

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const url = candidateUrls[attempt % candidateUrls.length];

    // 1. Primary fetch attempt (bypass potentially stale/truncated cache on retries)
    try {
      const response = await fetchFn(url, {
        credentials: 'same-origin',
        cache: attempt === 0 ? 'default' : 'no-store',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} loading ${url}`);
      }
      const buffer = await response.arrayBuffer();
      if (!isValidGlbBuffer(buffer)) {
        throw new Error(`Invalid or truncated GLB payload (${buffer.byteLength} bytes) from ${url}`);
      }
      return buffer;
    } catch (fetchErr) {
      lastError = fetchErr;
    }

    // 2. Safari/WebKit fallback: XHR often succeeds when fetch throws transient "Load failed" on multi-MB streams
    try {
      const buffer = await xhrFn(url);
      if (isValidGlbBuffer(buffer)) {
        return buffer;
      }
      lastError = new Error(`Invalid or truncated XHR GLB payload (${buffer.byteLength} bytes) from ${url}`);
    } catch (xhrErr) {
      lastError = xhrErr;
    }

    if (attempt < maxAttempts - 1) {
      await sleep(baseDelayMs * Math.pow(2, attempt));
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

const gltfCache = new Map<string, Promise<GLTF>>();

/**
 * Loads and caches a GLB asset by relative public path.
 * Automatically evicts failed promises from cache so transient network blips never poison future spawns.
 */
export function loadCachedGlb(relativePath: string): Promise<GLTF> {
  const existing = gltfCache.get(relativePath);
  if (existing) return existing;

  const candidates = resolveModelCandidateUrls(relativePath);
  const promise = fetchGlbBufferWithRetry(candidates)
    .then((buffer) => {
      const loader = new GLTFLoader();
      return loader.parseAsync(buffer, '');
    })
    .catch((err) => {
      // Critical: never keep a permanently rejected promise cached
      gltfCache.delete(relativePath);
      throw err;
    });

  gltfCache.set(relativePath, promise);
  return promise;
}
