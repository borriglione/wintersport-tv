const userAgent = 'Mozilla/5.0 (compatible; wintersport-tv/1.0; +https://github.com/borriglione/wintersport-tv)';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchResponse(url, { headers = {}, attempts = 3, timeoutMs = 20000 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': userAgent, 'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8', ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.status === 404) return response;
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(1000 * attempt);
    }
  }
  throw lastError;
}

async function fetchText(url, options) {
  const response = await fetchResponse(url, options);
  if (response.status === 404) return null;
  return response.text();
}

async function fetchJson(url, options) {
  const response = await fetchResponse(url, { ...options, headers: { Accept: 'application/json', ...options?.headers } });
  if (response.status === 404) return null;
  return response.json();
}

export { fetchText, fetchJson, sleep };
