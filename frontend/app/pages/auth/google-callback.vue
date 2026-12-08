<script setup>
// El backend vuelve aquí después de Google, con la cookie del refresh token ya puesta.
// El token NO viene en la URL: se pide con /auth/refresh.
const error = ref(false);
onMounted(async () => {
  if (await useAuth().refresh()) await navigateTo('/');
  else error.value = true;
});
</script>

<template>
  <div class="form-narrow">
    <p v-if="!error" class="muted">Completando el inicio de sesión con Google…</p>
    <p v-else class="alert error">No se pudo iniciar sesión con Google. <NuxtLink to="/login">Intente de nuevo</NuxtLink>.</p>
  </div>
</template>