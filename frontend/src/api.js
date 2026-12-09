const BASE = '/api';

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

  const res = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    body: isForm
      ? options.body
      : options.body !== undefined
      ? JSON.stringify(options.body)
      : undefined,
  });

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
    const detail = data && data.detail;
    if (Array.isArray(detail)) {
      throw new Error(detail.map((d) => `${(d.loc || []).slice(-1)[0] || 'field'}: ${d.msg}`).join('; '));
    }
    throw new Error(detail || 'Request failed');
  }

  return data;
}
