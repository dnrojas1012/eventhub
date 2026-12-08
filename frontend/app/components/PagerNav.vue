<script setup>
// Paginación para las respuestas { data, meta: { page, totalPages, total } } de la API
const props = defineProps({ meta: { type: Object, default: null } });
const emit = defineEmits(['change']);
const go = (page) => emit('change', page);
</script>

<template>
  <div v-if="props.meta && props.meta.totalPages > 1" class="actions" style="margin-top: 16px">
    <button class="btn btn-sm" :disabled="props.meta.page <= 1" @click="go(props.meta.page - 1)">Anterior</button>
    <span class="small muted">Página {{ props.meta.page }} de {{ props.meta.totalPages }} ({{ props.meta.total }} en total)</span>
    <button class="btn btn-sm" :disabled="props.meta.page >= props.meta.totalPages" @click="go(props.meta.page + 1)">Siguiente</button>
  </div>
</template>