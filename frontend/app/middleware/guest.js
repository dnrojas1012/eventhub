// Páginas de login y registro: si ya hay sesión, no tiene sentido mostrarlas.
export default defineNuxtRouteMiddleware(() => {
  if (useAuth().user.value) return navigateTo('/');
});