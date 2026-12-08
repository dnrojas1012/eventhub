<script setup>
// Eventos que gestiona el usuario (ORGANIZER: los suyos; ADMIN: todos)
definePageMeta({ middleware: 'auth', roles: ['ORGANIZER', 'ADMIN'] });
const api = useApi();
const status = ref('');
const page = ref(1);
const { data } = await useAsyncData('manage-events', () => api.get('/events/manage', { page: page.value, limit: 15, sort: 'newest', ...(status.value ? { status: status.value } : {}) }), { watch: [status, page] });
</script>

<template>
  <div>
    <div class="actions" style="justify-content: space-between">
      <h1>Gestionar eventos</h1>
      <NuxtLink to="/organizer/events/new" class="btn btn-primary">Nuevo evento</NuxtLink>
    </div>
    <select v-model="status" style="max-width: 220px; margin-bottom: 14px" @change="page = 1">
      <option value="">Todos los estados</option><option value="DRAFT">Borradores</option><option value="PUBLISHED">Publicados</option><option value="CANCELLED">Cancelados</option>
    </select>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Evento</th><th>Fecha</th><th>Estado</th><th>Espacios</th><th>Organizador</th><th /></tr></thead>
        <tbody>
          <tr v-for="e in data?.data || []" :key="e.id">
            <td>{{ e.title }}</td>
            <td>{{ formatDate(e.startDate) }}</td>
            <td><span :class="['badge', e.status]">{{ label(e.status) }}</span> <span v-if="e.isFinished" class="badge">Finalizado</span></td>
            <td>{{ e.availableSpots }} / {{ e.capacity }}</td>
            <td>{{ e.organizer?.name }}</td>
            <td><NuxtLink :to="`/organizer/events/${e.id}`" class="btn btn-sm">Abrir</NuxtLink></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="data && !data.data.length" class="muted">No hay eventos.</p>
    <PagerNav :meta="data?.meta" @change="(p) => (page = p)" />
  </div>
</template>