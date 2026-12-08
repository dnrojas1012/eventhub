// Al abrir o recargar la página: intenta recuperar la sesión con la cookie del refresh token.
// Se espera a que termine antes de mostrar páginas protegidas.
export default defineNuxtPlugin(async () => {
  await useAuth().refresh();
});