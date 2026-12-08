<script setup>
// Módulo de validación de entradas (RF-06): el organizador escanea el QR con la cámara.
// Para que la cámara funcione el sitio debe abrirse en http://localhost o por HTTPS.
// La regla "una entrada no se usa dos veces" está en el backend (operación atómica).
definePageMeta({ middleware: 'auth', roles: ['ORGANIZER', 'ADMIN'] });
const api = useApi();
const video = ref(null);
const scanning = ref(false);
const cameraError = ref('');
const result = ref(null);
const manual = ref('');
let scanner = null;
let busy = false;
let last = { text: '', at: 0 };

const MESSAGES = {
  TICKET_ALREADY_USED: 'Esta entrada YA FUE UTILIZADA',
  TICKET_CANCELLED: 'Entrada CANCELADA',
  EVENT_CANCELLED: 'El evento fue CANCELADO',
  INVALID_QR: 'Código QR NO VÁLIDO',
  FORBIDDEN: 'Esta entrada es de un evento que usted no organiza',
};

async function validate(text) {
  // Evita mandar la misma lectura varias veces seguidas (la cámara lee muchas veces por segundo)
  if (busy || (text === last.text && Date.now() - last.at < 4000)) return;
  busy = true;
  last = { text, at: Date.now() };
  try {
    const { data } = await api.post('/tickets/validate', { qr: text.trim() });
    result.value = { ok: true, name: data.user?.name, event: data.event?.title, code: data.code, at: data.usedAt };
  } catch (err) {
    const extra = err.code === 'TICKET_ALREADY_USED' && err.details?.[0]?.usedAt ? ` (el ${formatDate(err.details[0].usedAt)})` : '';
    result.value = { ok: false, text: (MESSAGES[err.code] || err.message) + extra };
  } finally {
    busy = false;
  }
}

async function start() {
  cameraError.value = '';
  try {
    const { default: QrScanner } = await import('qr-scanner'); // solo se carga en esta página
    scanner = new QrScanner(video.value, (r) => validate(r.data), { returnDetailedScanResult: true, highlightScanRegion: true });
    await scanner.start();
    scanning.value = true;
  } catch (err) {
    cameraError.value = `No se pudo abrir la cámara: ${err?.message || err}. Puede pegar el contenido del QR abajo.`;
  }
}
function stop() {
  scanner?.stop();
  scanning.value = false;
}
onBeforeUnmount(() => scanner?.destroy());
</script>

<template>
  <div>
    <h1>Validar entradas</h1>
    <div class="detail">
      <div class="card scanner">
        <video ref="video" muted playsinline />
        <div class="actions" style="margin-top: 10px">
          <button v-if="!scanning" class="btn btn-primary" @click="start">Encender cámara</button>
          <button v-else class="btn" @click="stop">Detener</button>
        </div>
        <p v-if="cameraError" class="alert warn" style="margin-top: 10px">{{ cameraError }}</p>
      </div>
      <div>
        <div v-if="result" :class="['alert', 'result', result.ok ? 'ok' : 'error']">
          <template v-if="result.ok">
            <strong>✔ ENTRADA VÁLIDA</strong><br>
            {{ result.name }} · {{ result.event }}<br>
            <span class="small">{{ result.code }} · ingreso registrado {{ formatDate(result.at) }}</span>
          </template>
          <template v-else><strong>✖ {{ result.text }}</strong></template>
        </div>
        <p v-else class="muted">Apunte la cámara al QR de la entrada.</p>
        <div class="card">
          <label for="manual">Sin cámara: pegue el contenido del QR</label>
          <input id="manual" v-model="manual" placeholder="EH1.xxxxxxxx.xxxxxxxx">
          <button class="btn" style="margin-top: 8px" :disabled="manual.length < 10" @click="validate(manual)">Validar</button>
        </div>
      </div>
    </div>
  </div>
</template>