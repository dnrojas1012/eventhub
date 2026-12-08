<script setup>
definePageMeta({ middleware: 'guest' });
const api = useApi();
const form = reactive({ name: '', email: '', password: '' });
const error = ref('');
const done = ref(false);
const loading = ref(false);

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    await api.post('/auth/register', form);
    done.value = true;
  } catch (err) {
    error.value = errorText(err);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="form-narrow">
    <h1>Crear cuenta</h1>
    <div v-if="done" class="alert ok">
      Cuenta creada. Le enviamos un correo a <strong>{{ form.email }}</strong> para verificarla (el enlace vence en 1 hora).
    </div>
    <template v-else>
      <p v-if="error" class="alert error">{{ error }}</p>
      <form class="card" @submit.prevent="submit">
        <div class="field">
          <label for="name">Nombre completo</label>
          <input id="name" v-model="form.name" required minlength="2" maxlength="80" autocomplete="name">
        </div>
        <div class="field">
          <label for="email">Correo</label>
          <input id="email" v-model="form.email" type="email" required autocomplete="email">
        </div>
        <div class="field">
          <label for="password">Contraseña</label>
          <input id="password" v-model="form.password" type="password" required minlength="8" autocomplete="new-password">
          <p class="small muted">Mínimo 8 caracteres, con mayúscula, minúscula y número.</p>
        </div>
        <button class="btn btn-primary" :disabled="loading">{{ loading ? 'Creando…' : 'Crear cuenta' }}</button>
      </form>
      <p class="small muted" style="margin-top: 16px">Las cuentas nuevas son de asistente. Un administrador puede asignar el rol de organizador.</p>
    </template>
  </div>
</template>