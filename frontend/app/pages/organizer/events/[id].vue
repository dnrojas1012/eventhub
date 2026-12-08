<script setup>
// Gestión de un evento: editar, imagen, publicar, cancelar y ver quiénes reservaron
definePageMeta({ middleware: 'auth', roles: ['ORGANIZER', 'ADMIN'] });
const route = useRoute();
const api = useApi();
const id = route.params.id;
const msg = ref(route.query.created ? { ok: true, text: 'Borrador creado. Suba una imagen y publíquelo cuando esté listo.' } : null);
const ok = (text) => { msg.value = { ok: true, text }; };
const fail = (err) => { msg.value = { ok: false, text: errorText(err) }; };

const { data: event, error, refresh } = await useAsyncData(`manage-${id}`, () => api.get(`/events/${id}`).then((r) => r.data));
const formKey = ref(0); // fuerza a recrear el formulario con los datos nuevos

const editable = computed(() => event.value && event.value.status !== 'CANCELLED' && !event.value.isFinished);
const saving = ref(false);
async function save(body) {
  saving.value = true;
  try {
    await api.patch(`/events/${id}`, body);
    await refresh();
    formKey.value += 1;
    ok('Cambios guardados.');
  } catch (err) {
    fail(err);
  } finally {
    saving.value = false;
  }
}

// Imagen: multipart/form-data con el campo "image" (máximo 2 MB, JPG/PNG/WebP)
const uploading = ref(false);
async function upload(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    msg.value = { ok: false, text: 'La imagen supera 2 MB' };
    return;
  }
  const body = new FormData();
  body.append('image', file);
  uploading.value = true;
  try {
    await api.put(`/events/${id}/image`, body);
    await refresh();
    ok('Imagen actualizada.');
  } catch (err) {
    fail(err);
  } finally {
    uploading.value = false;
    e.target.value = '';
  }
}

async function publish() {
  try {
    await api.post(`/events/${id}/publish`);
    await refresh();
    ok('Evento publicado: ya aparece en el catálogo.');
  } catch (err) {
    fail(err);
  }
}

const cancelReason = ref('');
async function cancelEvent() {
  try {
    const { data } = await api.post(`/events/${id}/cancel`, { reason: cancelReason.value });
    await refresh();
    ok(`Evento cancelado. Se cancelaron ${data.cancelledReservations} reservaciones y se avisó por correo.`);
  } catch (err) {
    fail(err);
  }
}

// Quiénes reservaron
const resPage = ref(1);
const { data: reservations } = await useAsyncData(`event-res-${id}`, () => api.get(`/events/${id}/reservations`, { page: resPage.value, limit: 20 }), { watch: [resPage] });
</script>

<template>
  <div>
    <p v-if="error" class="alert error">{{ error.message }}</p>
    <template v-else-if="event">
      <div class="actions" style="justify-content: space-between">
        <h1>{{ event.title }}</h1>
        <span><span :class="['badge', event.status]">{{ label(event.status) }}</span> <span v-if="event.isFinished" class="badge">Finalizado</span></span>
      </div>
      <p v-if="msg" :class="['alert', msg.ok ? 'ok' : 'error']">{{ msg.text }}</p>

      <div class="detail">
        <div>
          <h2 style="margin-top: 0">Datos del evento</h2>
          <EventForm v-if="editable" :key="formKey" :initial="event" :saving="saving" submit-text="Guardar cambios" @submit="save" />
          <p v-else class="muted">Un evento cancelado o finalizado ya no se puede editar.</p>
        </div>
        <aside>
          <div class="card" style="margin-bottom: 14px">
            <h2 style="margin-top: 0">Imagen</h2>
            <img v-if="event.imageUrl" :src="event.imageUrl" alt="Imagen del evento" class="cover-lg" style="margin-bottom: 10px">
            <p v-else class="small muted">Sin imagen. Es obligatoria para publicar.</p>
            <input v-if="editable" type="file" accept="image/jpeg,image/png,image/webp" :disabled="uploading" @change="upload">
            <p class="small muted">JPG, PNG o WebP, máximo 2 MB.</p>
          </div>
          <div class="card" style="margin-bottom: 14px">
            <h2 style="margin-top: 0">Estado</h2>
            <p class="small">Espacios: {{ event.availableSpots }} de {{ event.capacity }}</p>
            <button v-if="event.status === 'DRAFT'" class="btn btn-primary" @click="publish">Publicar</button>
            <NuxtLink v-if="event.status === 'PUBLISHED'" :to="`/events/${id}`" class="btn btn-ghost">Ver en el catálogo</NuxtLink>
            <template v-if="event.status !== 'CANCELLED' && !event.isFinished">
              <div class="field" style="margin-top: 14px">
                <label for="reason">Motivo de cancelación</label>
                <input id="reason" v-model="cancelReason" minlength="5" maxlength="300">
              </div>
              <button class="btn btn-danger" :disabled="cancelReason.trim().length < 5" @click="cancelEvent">Cancelar evento</button>
              <p class="small muted">Cancela todas las reservaciones y entradas, y avisa por correo a cada asistente.</p>
            </template>
          </div>
        </aside>
      </div>

      <h2>Reservaciones ({{ reservations?.meta?.total ?? 0 }})</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Asistente</th><th>Correo</th><th>Reservó</th><th>Estado</th></tr></thead>
          <tbody>
            <tr v-for="r in reservations?.data || []" :key="r.id">
              <td>{{ r.user?.name }}</td>
              <td>{{ r.user?.email }}</td>
              <td>{{ formatDate(r.createdAt) }}</td>
              <td><span :class="['badge', r.status]">{{ label(r.status) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <PagerNav :meta="reservations?.meta" @change="(p) => (resPage = p)" />
    </template>
  </div>
</template>