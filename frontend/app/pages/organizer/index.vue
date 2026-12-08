<script setup>
// Dashboard del organizador (RF-08) y reporte PDF (función serverless, RC-02)
definePageMeta({ middleware: 'auth', roles: ['ORGANIZER', 'ADMIN'] });
const api = useApi();
const route = useRoute();
// El ADMIN puede ver el de otro organizador con ?organizerId= (el backend lo ignora si no es ADMIN)
const organizerId = computed(() => route.query.organizerId);
const { data: d, error } = await useAsyncData('dash-org', () => api.get('/dashboard/organizer', organizerId.value ? { organizerId: organizerId.value } : {}).then((r) => r.data), { watch: [organizerId] });

const report = ref(null);
const reportLoading = ref(false);
async function generateReport() {
  reportLoading.value = true;
  report.value = null;
  try {
    const { data } = await api.post('/reports/organizer', organizerId.value ? { organizerId: organizerId.value } : {});
    report.value = { ok: true, url: data.url };
  } catch (err) {
    report.value = { ok: false, text: errorText(err) };
  } finally {
    reportLoading.value = false;
  }
}
</script>

<template>
  <div>
    <div class="actions" style="justify-content: space-between">
      <h1>{{ organizerId ? 'Dashboard del organizador' : 'Mi panel' }}</h1>
      <div class="actions">
        <NuxtLink to="/organizer/events/new" class="btn btn-primary">Nuevo evento</NuxtLink>
        <button class="btn" :disabled="reportLoading" @click="generateReport">{{ reportLoading ? 'Generando PDF…' : 'Generar reporte PDF' }}</button>
      </div>
    </div>
    <div v-if="report" :class="['alert', report.ok ? 'ok' : 'error']">
      <template v-if="report.ok">Reporte listo: <a :href="report.url" target="_blank" rel="noopener">descargar PDF</a> (el enlace vence en 1 hora).</template>
      <template v-else>{{ report.text }}</template>
    </div>
    <p v-if="error" class="alert error">{{ error.message }}</p>

    <template v-if="d">
      <div class="stats">
        <StatCard name="Eventos creados" :value="d.events.total" />
        <StatCard name="Eventos activos" :value="d.events.active" />
        <StatCard name="Reservaciones confirmadas" :value="d.reservations.CONFIRMED" />
        <StatCard name="Reservaciones canceladas" :value="d.reservations.CANCELLED" />
        <StatCard name="Espacios disponibles" :value="d.availableSpots" />
        <StatCard name="Ocupación" :value="`${d.occupancy.pct}%`" />
        <StatCard name="Asistentes que ingresaron" :value="d.reservations.ticketsUsed" />
        <StatCard name="Calificación promedio" :value="d.rating.count ? `★ ${d.rating.average}` : '-'" />
      </div>
      <p class="small muted">Por estado: {{ d.events.byStatus.PUBLISHED }} publicados, {{ d.events.byStatus.DRAFT }} borradores, {{ d.events.byStatus.CANCELLED }} cancelados. Ocupación = {{ d.occupancy.taken }} de {{ d.occupancy.capacity }} espacios de los eventos publicados.</p>

      <h2>Reservaciones por día (últimos 30 días)</h2>
      <div class="card"><DayBars :rows="d.reservations.perDayLast30" /></div>

      <h2>Próximos eventos</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Evento</th><th>Fecha</th><th>Espacios</th><th>Ocupación</th></tr></thead>
          <tbody>
            <tr v-for="e in d.upcomingEvents" :key="e.id">
              <td><NuxtLink :to="`/organizer/events/${e.id}`">{{ e.title }}</NuxtLink></td>
              <td>{{ formatDate(e.startDate) }}</td>
              <td>{{ e.availableSpots }} / {{ e.capacity }}</td>
              <td>{{ e.occupancyPct }}%</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!d.upcomingEvents.length" class="muted">No hay eventos próximos publicados.</p>
    </template>
  </div>
</template>