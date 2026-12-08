// Configuración de Nuxt 4 (frontend de EventHub).
export default defineNuxtConfig({
  compatibilityDate: '2026-08-01',
  // SPA: la página se arma en el navegador. El access token vive en memoria y el refresh token
  // en una cookie httpOnly del backend, así que no hace falta renderizar en servidor.
  // Además permite publicar el frontend como sitio estático (Etapa 11).
  ssr: false,
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'EventHub',
      htmlAttrs: { lang: 'es' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Gestión de eventos, reservaciones y entradas digitales' },
      ],
    },
  },
  // URL de la API.
  // - Desarrollo (npm run dev): el backend local.
  // - Producción (npm run generate, Etapa 11): "/api" en el MISMO dominio del frontend; Render reenvía
  //   /api/* al backend. Así la cookie del refresh token es "de primera parte" y no la bloquean
  //   Safari ni el modo incógnito.
  // Se puede cambiar con la variable de entorno NUXT_PUBLIC_API_BASE al construir.
  runtimeConfig: {
    public: { apiBase: process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:4000/api' },
  },
});