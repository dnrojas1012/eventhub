<script setup>
// CRUD de categorías (RF-09)
definePageMeta({ middleware: 'auth', roles: ['ADMIN'] });
const api = useApi();
const msg = ref(null);
const form = reactive({ name: '', description: '' });
const { data, refresh } = await useAsyncData('admin-categories', () => api.get('/categories', { includeInactive: 'true' }).then((r) => r.data));
const run = async (fn, okText) => {
  try {
    await fn();
    msg.value = { ok: true, text: okText };
    await refresh();
  } catch (err) {
    msg.value = { ok: false, text: errorText(err) };
  }
};
const create = () => run(async () => {
  await api.post('/categories', { name: form.name, description: form.description || undefined });
  form.name = '';
  form.description = '';
}, 'Categoría creada.');
const rename = (c, name) => run(() => api.patch(`/categories/${c.id}`, { name }), 'Categoría actualizada.');
const toggle = (c) => run(() => api.patch(`/categories/${c.id}`, { isActive: !c.isActive }), c.isActive ? 'Categoría desactivada.' : 'Categoría activada.');
const remove = (c) => run(() => api.del(`/categories/${c.id}`), 'Categoría eliminada.');
</script>

<template>
  <div>
    <h1>Categorías</h1>
    <p v-if="msg" :class="['alert', msg.ok ? 'ok' : 'error']">{{ msg.text }}</p>
    <form class="card actions" style="margin-bottom: 16px" @submit.prevent="create">
      <input v-model="form.name" placeholder="Nombre" required minlength="2" maxlength="50" style="max-width: 220px">
      <input v-model="form.description" placeholder="Descripción (opcional)" maxlength="200" style="max-width: 360px">
      <button class="btn btn-primary">Agregar</button>
    </form>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Nombre</th><th>Descripción</th><th>Estado</th><th /></tr></thead>
        <tbody>
          <tr v-for="c in data || []" :key="c.id">
            <td><input :value="c.name" style="max-width: 200px" @change="rename(c, $event.target.value)"></td>
            <td>{{ c.description }}</td>
            <td><span :class="['badge', c.isActive ? 'VISIBLE' : 'CANCELLED']">{{ c.isActive ? 'Activa' : 'Inactiva' }}</span></td>
            <td class="actions">
              <button class="btn btn-sm" @click="toggle(c)">{{ c.isActive ? 'Desactivar' : 'Activar' }}</button>
              <button class="btn btn-sm btn-danger" @click="remove(c)">Eliminar</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="small muted">Una categoría con eventos no se puede eliminar: desactívela para que no se use en eventos nuevos.</p>
  </div>
</template>