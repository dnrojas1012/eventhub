<script setup>
// Llega desde el enlace del correo: /verify-email?token=...
const route = useRoute();
const status = ref('loading');
const error = ref('');
onMounted(async () => {
  try {
    await useApi().post('/auth/verify-email', { token: route.query.token });
    await navigateTo({ path: '/login', query: { verified: 1 } });
  } catch (err) {
    status.value = 'error';
    error.value = errorText(err);
  }
});
</script>

<template>
  <div class="form-narrow">
    <h1>Verificación de correo</h1>
    <p v-if="status === 'loading'" class="muted">Verificando…</p>
    <p v-else class="alert error">{{ error }} Puede pedir un enlace nuevo desde la pantalla de inicio de sesión.</p>
  </div>
</template>