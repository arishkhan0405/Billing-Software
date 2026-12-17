export function getApiBase() {
  return localStorage.getItem('api_base_url') || '';
}

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('auth_token');
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const url = `${getApiBase()}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (options.rawResponse) {
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || `Request failed with status ${res.status}`);
    }
    return res;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !endpoint.includes('/auth/login')) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      window.dispatchEvent(new Event('auth:logout'));
    }
    const detailMsg = Array.isArray(data.details) ? ` (${data.details.join(', ')})` : '';
    throw new Error((data.error || `Request failed (${res.status})`) + detailMsg);
  }
  return data;
}
