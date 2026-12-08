<script setup>
// Dashboard administrativo (RF-09)
definePageMeta({ middleware: 'auth', roles: ['ADMIN'] });
const api = useApi();
const { data: d, error } = await useAsyncData('dash-admin', () => api.get('/dashboard/admin').then((r) => r.data));
</script>

<template>
  <div>
    <h1>Administración</h1>
    <div class="actions" style="margin-bottom: 16px">
      <NuxtLink to="/admin/users" class="btn">Usuarios y roles</NuxtLink>
      <NuxtLink to="/admin/categories" class="btn">Categorías</NuxtLink>
      <NuxtLink to="/organizer/events" class="btn">Todos los eventos</NuxtLink>
      <NuxtLink to="/admin/reservations" class="btn">Reservaciones</NuxtLink>
    </div>
    <p v-if="error" class="alert error">{{ error.message }}</p>
    <template v-if="d">
      <div class="stats">
        <StatCard name="Usuarios" :value="d.users.total" />
        <StatCard name="Asistentes" :value="d.users.byRole.ATTENDEE" />
        <StatCard name="Organizadores" :value="d.users.byRole.ORGANIZER" />
        <StatCard name="Usuarios inactivos" :value="d.users.inactive" />
        <StatCard name="Eventos publicados" :value="d.events.PUBLISHED" />
        <StatCard name="Borradores" :value="d.events.DRAFT" />
        <StatCard name="Eventos cancelados" :value="d.events.CANCELLED" />
        <StatCard name="Reservaciones confirmadas" :value="d.reservations.CONFIRMED" />
        <StatCard name="Entradas validadas" :value="d.reservations.ticketsUsed" />
        <StatCard name="Reseñas ocultas" :value="d.moderation.hiddenReviews" />
      </div>

      <h2>Reservaciones por día (últimos 30 días)</h2>
      <div class="card"><DayBars :rows="d.reservations.perDayLast30" /></div>

      <div class="row" style="margin-top: 8px">
        <div>
          <h2>Top 5 eventos</h2>
          <table>
            <thead><tr><th>Evento</th><th>Reservaciones</th></tr></thead>
            <tbody><tr v-for="e in d.topEvents" :key="e.id"><td><NuxtLink :to="`/events/${e.id}`">{{ e.title }}</NuxtLink></td><td>{{ e.reservations }} / {{ e.capacity }}</td></tr></tbody>
          </table>
        </div>
        <div>
          <h2>Eventos por categoría</h2>
          <table>
            <thead><tr><th>Categoría</th><th>Eventos</th></tr></thead>
            <tbody><tr v-for="c in d.eventsByCategory" :key="c.category"><td>{{ c.category }}</td><td>{{ c.events }}</td></tr></tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>