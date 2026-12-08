<script setup>
definePageMeta({ middleware: 'auth', roles: ['ORGANIZER', 'ADMIN'] });
const api = useApi();
const saving = ref(false);
const error = ref('');
async function create(body) {
  saving.value = true;
  error.value = '';
  try {
    const { data } = await api.post('/events', body);
    // Se crea como BORRADOR; en la siguiente pantalla se sube la imagen y se publica
    await navigateTo(`/organizer/events/${data.id}?created=1`);
  } catch (err) {
    error.value = errorText(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div>
    <h1>Nuevo evento</h1>
    <p class="muted">Se guarda como borrador. Después podrá subir la imagen y publicarlo.</p>
    <p v-if="error" class="alert error">{{ error }}</p>
    <EventForm :saving="saving" submit-text="Crear borrador" @submit="create" />
  </div>
</template>