<script setup>
// Detalle del evento: información, reservar (ATTENDEE) y reseñas (RF-04, RF-05, RF-07)
const route = useRoute();
const api = useApi();
const { user, hasRole } = useAuth();
const id = route.params.id;

const { data: event, error, refresh: reloadEvent } = await useAsyncData(`event-${id}`, () => api.get(`/events/${id}`).then((r) => r.data));

// --- Reservar ---
const reserving = ref(false);
const reserveMsg = ref(null);
async function reserve() {
  reserving.value = true;
  reserveMsg.value = null;
  try {
    const { data } = await api.post('/reservations', { eventId: id });
    reserveMsg.value = { ok: true, ticketId: data.ticket.id, code: data.ticket.code };
    await reloadEvent();
  } catch (err) {
    reserveMsg.value = { ok: false, text: errorText(err) };
  } finally {
    reserving.value = false;
  }
}

// --- Reseñas ---
const isAdmin = computed(() => hasRole('ADMIN'));
const reviewsPage = ref(1);
const { data: reviews, refresh: reloadReviews } = await useAsyncData(`reviews-${id}`, () => api.get(`/events/${id}/reviews`, {
  page: reviewsPage.value, limit: 10, ...(isAdmin.value ? { includeHidden: 'true' } : {}),
}), { watch: [reviewsPage] });

const myReview = computed(() => reviews.value?.data.find((r) => r.user?.id === user.value?.id));
const form = reactive({ rating: 0, comment: '' });
const editing = ref(false);
const reviewMsg = ref('');

function startEdit() {
  form.rating = myReview.value.rating;
  form.comment = myReview.value.comment;
  editing.value = true;
}
async function saveReview() {
  reviewMsg.value = '';
  if (!form.rating) {
    reviewMsg.value = 'Seleccione de 1 a 5 estrellas';
    return;
  }
  try {
    if (editing.value) await api.patch(`/reviews/${myReview.value.id}`, { rating: form.rating, comment: form.comment });
    else await api.post(`/events/${id}/reviews`, { rating: form.rating, comment: form.comment || undefined });
    editing.value = false;
    form.rating = 0;
    form.comment = '';
    await Promise.all([reloadReviews(), reloadEvent()]);
  } catch (err) {
    reviewMsg.value = errorText(err);
  }
}
async function deleteReview(review) {
  try {
    await api.del(`/reviews/${review.id}`);
    await Promise.all([reloadReviews(), reloadEvent()]);
  } catch (err) {
    reviewMsg.value = errorText(err);
  }
}

// Moderación (ADMIN): ocultar o volver a mostrar, siempre con motivo
const modReason = ref('');
async function moderate(review, hidden) {
  reviewMsg.value = '';
  try {
    await api.patch(`/reviews/${review.id}/moderation`, { hidden, reason: modReason.value });
    await Promise.all([reloadReviews(), reloadEvent()]);
  } catch (err) {
    reviewMsg.value = errorText(err);
  }
}

const canManage = computed(() => event.value && (hasRole('ADMIN') || (hasRole('ORGANIZER') && event.value.organizer?.id === user.value?.id)));
</script>

<template>
  <div>
    <p v-if="error" class="alert error">{{ error.statusCode === 404 ? 'Evento no encontrado' : error.message }}</p>
    <template v-else-if="event">
      <div class="detail">
        <div>
          <img v-if="event.imageUrl" :src="event.imageUrl" :alt="event.title" class="cover-lg">
          <div v-else class="cover-lg" />
          <h1 style="margin-top: 16px">{{ event.title }}</h1>
          <p class="muted">{{ event.category?.name }} · Organiza {{ event.organizer?.name }}</p>
          <p style="white-space: pre-line">{{ event.description }}</p>
        </div>

        <aside class="card">
          <p><span :class="['badge', event.status]">{{ label(event.status) }}</span>
            <span v-if="event.isFinished" class="badge">Finalizado</span></p>
          <p><strong>Inicio:</strong> {{ formatDate(event.startDate) }}<br><strong>Fin:</strong> {{ formatDate(event.endDate) }}</p>
          <p><strong>Lugar:</strong> {{ event.location.venue }}<span v-if="event.location.address">, {{ event.location.address }}</span>, {{ event.location.city }}</p>
          <p><strong>Precio:</strong> {{ formatPrice(event.price) }}</p>
          <p><strong>Espacios:</strong> {{ event.availableSpots }} de {{ event.capacity }}</p>
          <p v-if="event.ratingCount"><span class="stars">★</span> {{ event.ratingAvg }} ({{ event.ratingCount }} reseñas)</p>

          <template v-if="event.status === 'PUBLISHED' && !event.isFinished">
            <button v-if="hasRole('ATTENDEE')" class="btn btn-primary" style="width: 100%" :disabled="reserving || event.availableSpots < 1" @click="reserve">
              {{ event.availableSpots < 1 ? 'Agotado' : reserving ? 'Reservando…' : 'Reservar espacio' }}
            </button>
            <p v-else-if="!user" class="small"><NuxtLink :to="`/login?redirect=/events/${id}`">Inicie sesión</NuxtLink> para reservar.</p>
          </template>
          <p v-if="event.status === 'CANCELLED'" class="alert error">Evento cancelado. {{ event.cancelReason }}</p>

          <div v-if="reserveMsg" :class="['alert', reserveMsg.ok ? 'ok' : 'error']" style="margin-top: 12px">
            <template v-if="reserveMsg.ok">
              ¡Reservado! Entrada <strong>{{ reserveMsg.code }}</strong>. Le enviamos un correo de confirmación.
              <NuxtLink :to="`/tickets/${reserveMsg.ticketId}`">Ver mi entrada con QR</NuxtLink>
            </template>
            <template v-else>{{ reserveMsg.text }}</template>
          </div>

          <NuxtLink v-if="canManage" :to="`/organizer/events/${id}`" class="btn btn-ghost" style="width: 100%; text-align: center; margin-top: 12px">Gestionar este evento</NuxtLink>
        </aside>
      </div>

      <h2>Reseñas</h2>
      <p v-if="reviewMsg" class="alert error">{{ reviewMsg }}</p>

      <!-- Formulario: solo asistentes. El backend revisa que su entrada haya sido validada (USED). -->
      <div v-if="hasRole('ATTENDEE') && (!myReview || editing)" class="card" style="margin-bottom: 16px">
        <p class="small muted">Puede calificar si asistió al evento (su entrada fue validada en la entrada).</p>
        <StarInput v-model="form.rating" />
        <div class="field"><textarea v-model="form.comment" maxlength="1000" placeholder="Comentario (opcional)" /></div>
        <div class="actions">
          <button class="btn btn-primary" @click="saveReview">{{ editing ? 'Guardar cambios' : 'Publicar reseña' }}</button>
          <button v-if="editing" class="btn" @click="editing = false">Cancelar</button>
        </div>
      </div>

      <div v-if="isAdmin" class="field" style="max-width: 420px">
        <label for="mod">Motivo de moderación (obligatorio para ocultar o mostrar)</label>
        <input id="mod" v-model="modReason" placeholder="Ej. lenguaje ofensivo">
      </div>

      <p v-if="reviews && !reviews.data.length" class="muted">Todavía no hay reseñas.</p>
      <div v-for="r in reviews?.data || []" :key="r.id" class="card" style="margin-bottom: 10px">
        <div class="actions" style="justify-content: space-between">
          <strong>{{ r.user?.name }}</strong>
          <span><span class="stars">{{ '★'.repeat(r.rating) }}</span> <span class="small muted">{{ formatDate(r.createdAt, false) }}</span></span>
        </div>
        <p v-if="r.comment" style="margin: 6px 0">{{ r.comment }}</p>
        <p v-if="r.status === 'HIDDEN'" class="small"><span class="badge HIDDEN">Oculta</span> {{ r.moderationReason }}</p>
        <div class="actions">
          <template v-if="r.user?.id === user?.id && r.status === 'VISIBLE'">
            <button class="btn btn-sm" @click="startEdit">Editar</button>
            <button class="btn btn-sm btn-danger" @click="deleteReview(r)">Borrar</button>
          </template>
          <template v-if="isAdmin">
            <button v-if="r.status === 'VISIBLE'" class="btn btn-sm" @click="moderate(r, true)">Ocultar</button>
            <button v-else class="btn btn-sm" @click="moderate(r, false)">Mostrar</button>
            <button class="btn btn-sm btn-danger" @click="deleteReview(r)">Eliminar</button>
          </template>
        </div>
      </div>
      <PagerNav :meta="reviews?.meta" @change="(p) => (reviewsPage = p)" />
    </template>
  </div>
</template>