<script setup>
// Historial de reservaciones del asistente, con cancelación (hasta 24 h antes)
definePageMeta({ middleware: 'auth', roles: ['ATTENDEE'] });
const api = useApi();
const status = ref('');
const page = ref(1);
const msg = ref(null);
const { data, refresh } = await useAsyncData('my-reservations', () => api.get('/reservations/me', { page: page.value, limit: 10, ...(status.value ? { status: status.value } : {}) }), { watch: [status, page] });

async function cancel(r) {
  msg.value = null;
  try {
    await api.post(`/reservations/${r.id}/cancel`, {});
    msg.value = { ok: true, text: `Reservación de "${r.event.title}" cancelada. Le enviamos un correo.` };
    await refresh();
  } catch (err) {
    msg.value = { ok: false, text: errorText(err) };
  }
}
const canCancel = (r) => r.status === 'CONFIRMED' && new Date(r.event.startDate) - Date.now() > 24 * 3600 * 1000;
</script>

<template>
  <div>
    <h1>Mis reservaciones</h1>
    <div class="actions" style="margin-bottom: 14px">
      <select v-model="status" style="max-width: 220px" @change="page = 1">
        <option value="">Todas</option><option value="CONFIRMED">Confirmadas</option><option value="CANCELLED">Canceladas</option>
      </select>
      <NuxtLink to="/my/tickets" class="btn btn-ghost">Ver mis entradas</NuxtLink>
    </div>
    <p v-if="msg" :class="['alert', msg.ok ? 'ok' : 'error']">{{ msg.text }}</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Evento</th><th>Fecha del evento</th><th>Reservada</th><th>Estado</th><th /></tr></thead>
        <tbody>
          <tr v-for="r in data?.data || []" :key="r.id">
            <td><NuxtLink :to="`/events/${r.event.id}`">{{ r.event.title }}</NuxtLink></td>
            <td>{{ formatDate(r.event.startDate) }}</td>
            <td>{{ formatDate(r.createdAt) }}</td>
            <td><span :class="['badge', r.status]">{{ label(r.status) }}</span></td>
            <td>
              <button v-if="canCancel(r)" class="btn btn-sm btn-danger" @click="cancel(r)">Cancelar</button>
              <span v-else-if="r.status === 'CONFIRMED'" class="small muted">Menos de 24 h: ya no se cancela</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="data && !data.data.length" class="muted">No tiene reservaciones.</p>
    <PagerNav :meta="data?.meta" @change="(p) => (page = p)" />
  </div>
</template>