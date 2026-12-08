<script setup>
defineProps({ event: { type: Object, required: true } });
</script>

<template>
  <NuxtLink :to="`/events/${event.id}`" class="card event-card">
    <img v-if="event.imageUrl" :src="event.imageUrl" :alt="event.title" class="cover" loading="lazy">
    <div v-else class="cover" />
    <div class="body">
      <span class="muted small">{{ event.category?.name }} · {{ event.location?.city }}</span>
      <h3>{{ event.title }}</h3>
      <span class="small">{{ formatDate(event.startDate) }}</span>
      <span class="small">
        <strong>{{ formatPrice(event.price) }}</strong>
        · {{ event.availableSpots > 0 ? `${event.availableSpots} espacios` : 'Agotado' }}
        <span v-if="event.ratingCount" class="stars"> ★ {{ event.ratingAvg }}</span>
      </span>
    </div>
  </NuxtLink>
</template>