<script setup>
// Catálogo público de eventos con búsqueda y filtros (RF-04)
const api = useApi();
const filters = reactive({ search: '', category: '', city: '', from: '', free: '', sort: 'date', page: 1 });
const { data: categories } = await useAsyncData('categories', () => api.get('/categories').then((r) => r.data));

// Solo se envían los filtros con valor
const query = computed(() => {
  const q = { page: filters.page, limit: 12, sort: filters.sort };
  if (filters.search) q.search = filters.search;
  if (filters.category) q.category = filters.category;
  if (filters.city) q.city = filters.city;
  if (filters.from) q.from = new Date(`${filters.from}T00:00:00`).toISOString();
  if (filters.free) q.free = filters.free;
  return q;
});
const { data, error, pending } = await useAsyncData('events', () => api.get('/events', query.value), { watch: [query] });

// Al cambiar un filtro se vuelve a la página 1
watch(() => [filters.search, filters.category, filters.city, filters.from, filters.free, filters.sort], () => { filters.page = 1; });
</script>

<template>
  <div>
    <h1>Próximos eventos</h1>
    <div class="card" style="margin-bottom: 18px">
      <div class="row">
        <div><label for="s">Buscar</label><input id="s" v-model.lazy="filters.search" placeholder="Nombre o descripción"></div>
        <div>
          <label for="c">Categoría</label>
          <select id="c" v-model="filters.category">
            <option value="">Todas</option>
            <option v-for="c in categories || []" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
        <div><label for="ci">Ciudad</label><input id="ci" v-model.lazy="filters.city" placeholder="Ciudad Quesada"></div>
        <div><label for="f">Desde</label><input id="f" v-model="filters.from" type="date"></div>
        <div>
          <label for="p">Precio</label>
          <select id="p" v-model="filters.free"><option value="">Todos</option><option value="true">Gratis</option><option value="false">De pago</option></select>
        </div>
        <div>
          <label for="o">Ordenar</label>
          <select id="o" v-model="filters.sort">
            <option value="date">Fecha (más cercana)</option>
            <option value="price">Precio (menor)</option>
            <option value="-price">Precio (mayor)</option>
            <option value="newest">Más recientes</option>
          </select>
        </div>
      </div>
    </div>

    <p v-if="error" class="alert error">{{ error.message }}</p>
    <p v-else-if="pending" class="muted">Cargando…</p>
    <template v-else-if="data">
      <p v-if="!data.data.length" class="muted">No hay eventos con esos filtros.</p>
      <div class="grid">
        <EventCard v-for="ev in data.data" :key="ev.id" :event="ev" />
      </div>
      <PagerNav :meta="data.meta" @change="(p) => (filters.page = p)" />
    </template>
  </div>
</template>