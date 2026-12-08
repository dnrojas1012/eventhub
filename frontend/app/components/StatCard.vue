<script setup>
defineProps({ name: { type: String, required: true }, value: { type: [Number, String], required: true } });
</script>

<template>
  <div class="card stat">
    <div class="value">{{ value }}</div>
    <div class="name">{{ name }}</div>
  </div>
</template>