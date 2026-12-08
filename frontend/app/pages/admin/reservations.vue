<script setup>
// Consulta de todas las reservaciones (RF-09)
definePageMeta({ middleware: 'auth', roles: ['ADMIN'] });
const api = useApi();
const status = ref('');
const page = ref(1);
const { data } = await useAsyncData('admin-res', () => api.get('/reservations', { page: page.value, limit: 20, ...(status.value ? { status: status.value } : {}) }), { watch: [status, page] });
</script>

<template>
  <div>
    <h1>Reservaciones</h1>
    <select v-model="status" style="max-width: 220px; margin-bottom: 14px" @change="page = 1">
      <option value="">Todas</option><option value="CONFIRMED">Confirmadas</option><option value="CANCELLED">Canceladas</option>
    </select>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Evento</th><th>Asistente</th><th>Correo</th><th>Fecha</th><th>Estado</th></tr></thead>
        <tbody>
          <tr v-for="r in data?.data || []" :key="r.id">
            <td><NuxtLink v-if="r.event" :to="`/events/${r.event.id}`">{{ r.event.title }}</NuxtLink></td>
            <td>{{ r.user?.name }}</td>
            <td>{{ r.user?.email }}</td>
            <td>{{ formatDate(r.createdAt) }}</td>
            <td><span :class="['badge', r.status]">{{ label(r.status) }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :meta="data?.meta" @change="(p) => (page = p)" />
  </div>
</template>