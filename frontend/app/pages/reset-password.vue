<script setup>
// Llega desde el enlace del correo: /reset-password?token=...
const route = useRoute();
const password = ref('');
const confirm = ref('');
const error = ref('');
async function submit() {
  error.value = '';
  if (password.value !== confirm.value) {
    error.value = 'Las contraseñas no coinciden';
    return;
  }
  try {
    await useApi().post('/auth/reset-password', { token: route.query.token, password: password.value });
    await navigateTo({ path: '/login', query: { reset: 1 } });
  } catch (err) {
    error.value = errorText(err);
  }
}
</script>

<template>
  <div class="form-narrow">
    <h1>Nueva contraseña</h1>
    <p v-if="error" class="alert error">{{ error }}</p>
    <form class="card" @submit.prevent="submit">
      <div class="field">
        <label for="p1">Nueva contraseña</label>
        <input id="p1" v-model="password" type="password" required minlength="8" autocomplete="new-password">
      </div>
      <div class="field">
        <label for="p2">Repita la contraseña</label>
        <input id="p2" v-model="confirm" type="password" required minlength="8" autocomplete="new-password">
      </div>
      <button class="btn btn-primary">Cambiar contraseña</button>
    </form>
  </div>
</template>