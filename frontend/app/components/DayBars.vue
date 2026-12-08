<script setup>
// Gráfico de barras simple (sin librerías) para [{ date: 'AAAA-MM-DD', count }]
const props = defineProps({ rows: { type: Array, default: () => [] } });
const max = computed(() => Math.max(1, ...props.rows.map((r) => r.count)));
</script>

<template>
  <div v-if="props.rows.length">
    <div class="bars">
      <div v-for="r in props.rows" :key="r.date" class="bar" :style="{ height: `${(r.count / max) * 100}%` }" :title="`${r.date}: ${r.count}`">
        <span>{{ r.count }}</span>
      </div>
    </div>
    <div class="actions small muted" style="justify-content: space-between">
      <span>{{ props.rows[0].date }}</span><span>{{ props.rows[props.rows.length - 1].date }}</span>
    </div>
  </div>
  <p v-else class="muted">Sin reservaciones en los últimos 30 días.</p>
</template>