<script setup>
const email = ref('');
const sent = ref(false);
const error = ref('');
async function submit() {
  error.value = '';
  try {
    await useApi().post('/auth/forgot-password', { email: email.value });
    sent.value = true;
  } catch (err) {
    error.value = errorText(err);
  }
}
</script>

<template>
  <div class="form-narrow">
    <h1>Recuperar contraseña</h1>
    <p v-if="sent" class="alert ok">Si el correo está registrado, recibirá un enlace para cambiar la contraseña (vence en 1 hora).</p>
    <template v-else>
      <p v-if="error" class="alert error">{{ error }}</p>
      <form class="card" @submit.prevent="submit">
        <div class="field">
          <label for="email">Correo de su cuenta</label>
          <input id="email" v-model="email" type="email" required>
        </div>
        <button class="btn btn-primary">Enviar enlace</button>
      </form>
    </template>
  </div>
</template>