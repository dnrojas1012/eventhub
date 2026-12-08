// Cliente HTTP hacia la API. Agrega el access token y, si vence (401), lo renueva UNA vez y reintenta.
import { toApiError } from '~/utils/apiError';

export function useApi() {
  const config = useRuntimeConfig();
  const auth = useAuth();

  async function request(path, { method = 'GET', body, query, retry = true } = {}) {
    try {
      return await $fetch(path, {
        baseURL: config.public.apiBase,
        method,
        body,
        query,
        credentials: 'include',
        headers: auth.accessToken.value ? { Authorization: `Bearer ${auth.accessToken.value}` } : {},
      });
    } catch (err) {
      const expired = err?.response?.status === 401 && retry && auth.accessToken.value;
      if (expired && (await auth.refresh())) return request(path, { method, body, query, retry: false });
      throw toApiError(err);
    }
  }

  return {
    get: (path, query) => request(path, { query }),
    post: (path, body) => request(path, { method: 'POST', body }),
    patch: (path, body) => request(path, { method: 'PATCH', body }),
    put: (path, body) => request(path, { method: 'PUT', body }),
    del: (path) => request(path, { method: 'DELETE' }),
  };
}