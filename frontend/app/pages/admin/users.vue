<script setup>
// Gestión de usuarios: cambiar rol y activar/desactivar (RF-02, RF-09)
definePageMeta({ middleware: 'auth', roles: ['ADMIN'] });
const api = useApi();
const { user: me } = useAuth();
const filters = reactive({ role: '', search: '', page: 1 });
const msg = ref(null);
const { data, refresh } = await useAsyncData('admin-users', () => api.get('/users', {
  page: filters.page, limit: 20, ...(filters.role ? { role: filters.role } : {}), ...(filters.search ? { search: filters.search } : {}),
}), { watch: [() => filters.role, () => filters.search, () => filters.page] });

async function changeRole(u, role) {
  try {
    await api.patch(`/users/${u.id}/role`, { role });
    msg.value = { ok: true, text: `${u.name} ahora es ${label(role)}.` };
  } catch (err) {
    msg.value = { ok: false, text: errorText(err) };
  }
  await refresh();
}
async function toggleActive(u) {
  try {
    await api.patch(`/users/${u.id}/status`, { isActive: !u.isActive });
    msg.value = { ok: true, text: `${u.name} ${u.isActive ? 'desactivado' : 'activado'}.` };
  } catch (err) {
    msg.value = { ok: false, text: errorText(err) };
  }
  await refresh();
}
</script>

<template>
  <div>
    <h1>Usuarios</h1>
    <div class="row" style="margin-bottom: 14px; max-width: 600px">
      <input v-model.lazy="filters.search" placeholder="Buscar por nombre o correo" @change="filters.page = 1">
      <select v-model="filters.role" @change="filters.page = 1">
        <option value="">Todos los roles</option><option value="ATTENDEE">Asistentes</option><option value="ORGANIZER">Organizadores</option><option value="ADMIN">Administradores</option>
      </select>
    </div>
    <p v-if="msg" :class="['alert', msg.ok ? 'ok' : 'error']">{{ msg.text }}</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Verificado</th><th>Estado</th><th /></tr></thead>
        <tbody>
          <tr v-for="u in data?.data || []" :key="u.id">
            <td>{{ u.name }}</td>
            <td>{{ u.email }}</td>
            <td>
              <select :value="u.role" :disabled="u.id === me?.id" style="min-width: 140px" @change="changeRole(u, $event.target.value)">
                <option value="ATTENDEE">Asistente</option><option value="ORGANIZER">Organizador</option><option value="ADMIN">Administrador</option>
              </select>
            </td>
            <td>{{ u.emailVerified ? 'Sí' : 'No' }}</td>
            <td><span :class="['badge', u.isActive ? 'VISIBLE' : 'CANCELLED']">{{ u.isActive ? 'Activo' : 'Inactivo' }}</span></td>
            <td>
              <button class="btn btn-sm" :disabled="u.id === me?.id" @click="toggleActive(u)">{{ u.isActive ? 'Desactivar' : 'Activar' }}</button>
              <NuxtLink v-if="u.role === 'ORGANIZER'" :to="`/organizer?organizerId=${u.id}`" class="btn btn-sm btn-ghost">Dashboard</NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :meta="data?.meta" @change="(p) => (filters.page = p)" />
  </div>
</template>