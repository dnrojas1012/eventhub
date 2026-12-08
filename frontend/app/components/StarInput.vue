<script setup>
// Selector de calificación de 1 a 5 estrellas (v-model)
const model = defineModel({ type: Number, default: 0 });
</script>

<template>
  <div class="star-input" role="radiogroup" aria-label="Calificación">
    <button v-for="n in 5" :key="n" type="button" :class="{ on: n <= model }" :aria-label="`${n} estrellas`" @click="model = n">★</button>
  </div>
</template>