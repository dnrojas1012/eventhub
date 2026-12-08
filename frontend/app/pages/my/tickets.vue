<script setup>
definePageMeta({ middleware: 'auth', roles: ['ATTENDEE'] });
const api = useApi();
const page = ref(1);
const { data } = await useAsyncData('my-tickets', () => api.get('/tickets/me', { page: page.value, limit: 12 }), { watch: [page] });
</script>

<template>
  <div>
    <h1>Mis entradas</h1>
    <p v-if="data && !data.data.length" class="muted">Todavía no tiene entradas. <NuxtLink to="/">Busque un evento</NuxtLink>.</p>
    <div class="grid">
      <NuxtLink v-for="t in data?.data || []" :key="t.id" :to="`/tickets/${t.id}`" class="card" style="text-decoration: none; color: inherit">
        <p style="margin: 0"><span :class="['badge', t.status]">{{ label(t.status) }}</span></p>
        <h3 style="margin: 8px 0 4px">{{ t.event?.title }}</h3>
        <p class="small muted" style="margin: 0">{{ formatDate(t.event?.startDate) }}</p>
        <p class="small" style="margin: 6px 0 0">Código <strong>{{ t.code }}</strong></p>
      </NuxtLink>
    </div>
    <PagerNav :meta="data?.meta" @change="(p) => (page = p)" />
  </div>
</template>