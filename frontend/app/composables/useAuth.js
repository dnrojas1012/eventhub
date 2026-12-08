// Sesión del usuario.
// - access token: SOLO en memoria (useState). Si alguien inyecta JavaScript, no lo encuentra en localStorage.
// - refresh token: en la cookie httpOnly "eh_refresh" que pone el backend; JavaScript no puede leerla.
// Al recargar la página la memoria se borra, así que el plugin auth.client.js llama a /auth/refresh
// y la cookie devuelve la sesión.
import { toApiError } from '~/utils/apiError';

// Una sola renovación a la vez: el backend rota el refresh token y detecta reutilización.
// Si dos peticiones lo renovaran al mismo tiempo, la segunda parecería un robo y cerraría la sesión.
let refreshing = null;

export function useAuth() {
  const user = useState('auth-user', () => null);
  const accessToken = useState('auth-token', () => null);
  const config = useRuntimeConfig();

  const call = (path, options = {}) => $fetch(path, { baseURL: config.public.apiBase, credentials: 'include', ...options });

  function setSession(data) {
    user.value = data.user;
    accessToken.value = data.accessToken;
  }
  function clear() {
    user.value = null;
    accessToken.value = null;
  }

  async function login(email, password) {
    try {
      setSession((await call('/auth/login', { method: 'POST', body: { email, password } })).data);
    } catch (err) {
      throw toApiError(err);
    }
  }

  function refresh() {
    refreshing ??= call('/auth/refresh', { method: 'POST' })
      .then((res) => {
        setSession(res.data);
        return true;
      })
      .catch(() => {
        clear();
        return false;
      })
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  }

  async function logout() {
    try {
      await call('/auth/logout', { method: 'POST' });
    } catch {
      // aunque falle la red, en este navegador la sesión se cierra igual
    }
    clear();
    await navigateTo('/login');
  }

  const hasRole = (...roles) => !!user.value && roles.includes(user.value.role);

  return { user, accessToken, login, refresh, logout, hasRole, setSession };
}