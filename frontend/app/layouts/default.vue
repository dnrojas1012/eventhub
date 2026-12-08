<script setup>
const { user, hasRole, logout } = useAuth();
const menuOpen = ref(false);
const route = useRoute();
watch(() => route.fullPath, () => { menuOpen.value = false; });
</script>

<template>
  <div class="page">
    <header class="topbar">
      <div class="container topbar-inner">
        <NuxtLink to="/" class="brand">EventHub</NuxtLink>
        <button class="menu-toggle" aria-label="Menú" @click="menuOpen = !menuOpen">☰</button>
        <nav :class="['nav', { open: menuOpen }]">
          <NuxtLink to="/">Eventos</NuxtLink>
          <template v-if="hasRole('ATTENDEE')">
            <NuxtLink to="/my/reservations">Mis reservaciones</NuxtLink>
            <NuxtLink to="/my/tickets">Mis entradas</NuxtLink>
          </template>
          <template v-if="hasRole('ORGANIZER', 'ADMIN')">
            <NuxtLink to="/organizer">Mi panel</NuxtLink>
            <NuxtLink to="/organizer/events">Gestionar eventos</NuxtLink>
            <NuxtLink to="/validate">Validar entradas</NuxtLink>
          </template>
          <NuxtLink v-if="hasRole('ADMIN')" to="/admin">Administración</NuxtLink>
          <span class="spacer" />
          <template v-if="user">
            <span class="who">{{ user.name }} · {{ label(user.role) }}</span>
            <button class="btn btn-ghost" @click="logout">Salir</button>
          </template>
          <template v-else>
            <NuxtLink to="/login">Iniciar sesión</NuxtLink>
            <NuxtLink to="/register" class="btn btn-primary">Crear cuenta</NuxtLink>
          </template>
        </nav>
      </div>
    </header>
    <main class="container main">
      <slot />
    </main>
    <footer class="footer container">EventHub · ISW-621 · UTN San Carlos</footer>
  </div>
</template>