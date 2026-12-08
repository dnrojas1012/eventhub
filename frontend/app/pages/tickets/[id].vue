<script setup>
// Entrada digital (RF-06): evento, asistente, fecha de emisión y QR.
// El QR solo lo recibe el dueño y solo mientras la entrada esté VÁLIDA.
definePageMeta({ middleware: 'auth' });
const route = useRoute();
const api = useApi();
const { data: ticket, error } = await useAsyncData(`ticket-${route.params.id}`, () => api.get(`/tickets/${route.params.id}`).then((r) => r.data));
</script>

<template>
  <div class="form-narrow">
    <p v-if="error" class="alert error">Entrada no encontrada.</p>
    <div v-else-if="ticket" class="card qr-box">
      <h1 style="margin-bottom: 4px">{{ ticket.event?.title }}</h1>
      <p class="muted" style="margin-top: 0">{{ formatDate(ticket.event?.startDate) }} · {{ ticket.event?.location?.venue }}, {{ ticket.event?.location?.city }}</p>
      <img v-if="ticket.qrImage" :src="ticket.qrImage" alt="Código QR de la entrada">
      <p v-else-if="ticket.status === 'USED'" class="alert warn">Entrada utilizada el {{ formatDate(ticket.usedAt) }}.</p>
      <p v-else-if="ticket.status === 'CANCELLED'" class="alert error">Entrada cancelada: ya no sirve para ingresar.</p>
      <p style="font-size: 1.3rem; letter-spacing: 2px"><strong>{{ ticket.code }}</strong></p>
      <p><span :class="['badge', ticket.status]">{{ label(ticket.status) }}</span></p>
      <p class="small muted">A nombre de {{ ticket.user?.name }} · emitida el {{ formatDate(ticket.createdAt) }}</p>
      <p v-if="ticket.qrImage" class="small muted">Presente este QR en la entrada. Solo se puede usar una vez.</p>
      <details v-if="ticket.qrPayload" class="small muted" style="text-align: left">
        <summary>Contenido del QR (por si la cámara no lo puede leer)</summary>
        <code style="word-break: break-all">{{ ticket.qrPayload }}</code>
      </details>
    </div>
  </div>
</template>