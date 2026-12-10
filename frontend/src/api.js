/* global __AGRO_API_URL__ */
const ENV_API = typeof __AGRO_API_URL__ !== 'undefined' ? __AGRO_API_URL__ : '';

export function getApiOrigin() {
  const saved = (localStorage.getItem('agro_api_url') || '').trim();
  const raw = saved || ENV_API || '';
  return raw.replace(/\/+$/, '');
}

export function setApiOrigin(url) {
  const clean = (url || '').trim().replace(/\/+$/, '');
  if (clean) localStorage.setItem('agro_api_url', clean);
  else localStorage.removeItem('agro_api_url');
}

export function apiUrl(path) {
  const origin = getApiOrigin();
  const p = path.startsWith('/api') ? path : `/api${path.startsWith('/') ? path : `/${path}`}`;
  return `${origin}${p}`;
}

export function getToken() {
  return localStorage.getItem('agro_tok') || '';
}

export function setToken(tok) {
  if (tok) localStorage.setItem('agro_tok', tok);
  else localStorage.removeItem('agro_tok');
}

export async function api(path, options = {}) {
  const tok = getToken();
  const isForm = options.body instanceof FormData;
  const headers = {
    ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(apiUrl(path), {
      method: options.method || 'GET',
      headers,
      body: isForm
        ? options.body
        : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
    });
  } catch {
    throw new Error('Cannot reach backend server. Run the Python backend or set your Backend Server URL.');
  }

  if (options.raw) {
    if (!res.ok) throw new Error('Download failed');
    return res;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (res.status === 401 && tok && path !== '/login') {
    setToken('');
    window.dispatchEvent(new Event('agro-unauthorized'));
    throw new Error('Session expired. Please sign in again.');
  }

  if (!res.ok) {
    if (res.status === 404 && !data && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      throw new Error('Backend API not found on this static host. Deploy the Python backend (Render/Railway) and set Backend Server URL below.');
    }
    const detail = data && data.detail;
    if (Array.isArray(detail)) {
      throw new Error(detail.map((d) => `${(d.loc || []).slice(-1)[0] || 'field'}: ${d.msg}`).join('; '));
    }
    throw new Error(detail || 'Request failed');
  }

  return data;
}
