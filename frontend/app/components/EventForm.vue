<script setup>
// Formulario de evento (crear y editar). Emite "submit" con el cuerpo listo para la API.
const props = defineProps({
  initial: { type: Object, default: null },
  saving: { type: Boolean, default: false },
  submitText: { type: String, default: 'Guardar' },
});
const emit = defineEmits(['submit']);
const api = useApi();
const { data: categories } = await useAsyncData('categories-active', () => api.get('/categories').then((r) => r.data));

const ev = props.initial;
const form = reactive({
  title: ev?.title || '',
  description: ev?.description || '',
  category: ev?.category?.id || ev?.category || '',
  venue: ev?.location?.venue || '',
  address: ev?.location?.address || '',
  city: ev?.location?.city || '',
  startDate: toLocalInput(ev?.startDate),
  endDate: toLocalInput(ev?.endDate),
  capacity: ev?.capacity || 50,
  price: ev?.price ?? 0,
});

function submit() {
  const body = {
    title: form.title,
    description: form.description,
    category: form.category,
    location: { venue: form.venue, address: form.address, city: form.city },
    startDate: fromLocalInput(form.startDate),
    endDate: fromLocalInput(form.endDate),
    capacity: Number(form.capacity),
    price: Number(form.price),
  };
  // Al editar, si la fecha no se tocó no se envía (así no cambia por segundos y no se reinicia el recordatorio)
  if (ev && form.startDate === toLocalInput(ev.startDate)) delete body.startDate;
  if (ev && form.endDate === toLocalInput(ev.endDate)) delete body.endDate;
  emit('submit', body);
}
</script>

<template>
  <form class="card" @submit.prevent="submit">
    <div class="field">
      <label for="title">Nombre del evento</label>
      <input id="title" v-model="form.title" required minlength="3" maxlength="120">
    </div>
    <div class="field">
      <label for="description">Descripción</label>
      <textarea id="description" v-model="form.description" required minlength="10" maxlength="5000" />
    </div>
    <div class="row">
      <div class="field">
        <label for="category">Categoría</label>
        <select id="category" v-model="form.category" required>
          <option value="" disabled>Seleccione…</option>
          <option v-for="c in categories || []" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div class="field">
        <label for="capacity">Capacidad máxima</label>
        <input id="capacity" v-model="form.capacity" type="number" min="1" max="100000" required>
      </div>
      <div class="field">
        <label for="price">Precio (₡, 0 = gratis)</label>
        <input id="price" v-model="form.price" type="number" min="0" step="1" required>
      </div>
    </div>
    <div class="row">
      <div class="field">
        <label for="venue">Lugar</label>
        <input id="venue" v-model="form.venue" required minlength="2" maxlength="120" placeholder="Auditorio UTN">
      </div>
      <div class="field">
        <label for="address">Dirección (opcional)</label>
        <input id="address" v-model="form.address" maxlength="200">
      </div>
      <div class="field">
        <label for="city">Ciudad</label>
        <input id="city" v-model="form.city" required minlength="2" maxlength="80" placeholder="Ciudad Quesada">
      </div>
    </div>
    <div class="row">
      <div class="field">
        <label for="start">Inicio</label>
        <input id="start" v-model="form.startDate" type="datetime-local" required>
      </div>
      <div class="field">
        <label for="end">Fin</label>
        <input id="end" v-model="form.endDate" type="datetime-local" required>
      </div>
    </div>
    <button class="btn btn-primary" :disabled="saving">{{ saving ? 'Guardando…' : submitText }}</button>
  </form>
</template>