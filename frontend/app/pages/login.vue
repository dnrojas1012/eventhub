<script setup>
definePageMeta({ middleware: 'guest' });
const { login } = useAuth();
const config = useRuntimeConfig();
const route = useRoute();
const form = reactive({ email: '', password: '' });
const error = ref('');
const loading = ref(false);
const unverified = ref(false);

async function submit() {
  error.value = '';
  unverified.value = false;
  loading.value = true;
  try {
    await login(form.email, form.password);
    await navigateTo(route.query.redirect || '/');
  } catch (err) {
    error.value = errorText(err);
    unverified.value = err.code === 'EMAIL_NOT_VERIFIED';
  } finally {
    loading.value = false;
  }
}

async function resend() {
  await useApi().post('/auth/resend-verification', { email: form.email }).catch(() => {});
  error.value = 'Si la cuenta existe y no está verificada, le enviamos un nuevo correo.';
  unverified.value = false;
}

// Google: el navegador va al backend, que redirige a Google y luego vuelve a /auth/google-callback
const googleUrl = `${config.public.apiBase}/auth/google`;
</script>

<template>
  <div class="form-narrow">
    <h1>Iniciar sesión</h1>
    <p v-if="route.query.verified" class="alert ok">Correo verificado. Ya puede iniciar sesión.</p>
    <p v-if="route.query.reset" class="alert ok">Contraseña actualizada. Inicie sesión con la nueva.</p>
    <p v-if="error" class="alert error">{{ error }}
      <button v-if="unverified" class="btn btn-sm" type="button" @click="resend">Reenviar correo de verificación</button>
    </p>
    <form class="card" @submit.prevent="submit">
      <div class="field">
        <label for="email">Correo</label>
        <input id="email" v-model="form.email" type="email" required autocomplete="email">
      </div>
      <div class="field">
        <label for="password">Contraseña</label>
        <input id="password" v-model="form.password" type="password" required autocomplete="current-password">
      </div>
      <div class="actions">
        <button class="btn btn-primary" :disabled="loading">{{ loading ? 'Entrando…' : 'Entrar' }}</button>
        <NuxtLink to="/forgot-password" class="small">¿Olvidó su contraseña?</NuxtLink>
      </div>
    </form>
    <p style="text-align: center; margin: 16px 0">o</p>
    <a :href="googleUrl" class="btn btn-ghost" style="width: 100%; text-align: center">Continuar con Google</a>
    <p class="small muted" style="margin-top: 16px">¿No tiene cuenta? <NuxtLink to="/register">Regístrese</NuxtLink></p>
  </div>
</template>