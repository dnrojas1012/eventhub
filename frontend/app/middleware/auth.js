// Protege páginas: exige sesión y, si la página define "roles", que el usuario tenga uno de ellos.
// Uso en una página: definePageMeta({ middleware: 'auth', roles: ['ORGANIZER', 'ADMIN'] })
// OJO: esto solo es comodidad para el usuario. La seguridad real está en el backend,
// que vuelve a revisar el token y el rol en cada petición.
export default defineNuxtRouteMiddleware((to) => {
  const { user } = useAuth();
  if (!user.value) return navigateTo({ path: '/login', query: { redirect: to.fullPath } });
  const roles = to.meta.roles;
  if (roles && !roles.includes(user.value.role)) return navigateTo('/');
});