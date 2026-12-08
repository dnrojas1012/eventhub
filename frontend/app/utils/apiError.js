// Convierte el error de $fetch en uno simple con el formato de la API:
// { error: { code, message, details } }  ->  Error con .status, .code, .details
export function toApiError(err) {
  const body = err?.data?.error;
  const out = new Error(body?.message || 'No se pudo conectar con el servidor. Revise que el backend esté encendido.');
  out.status = err?.response?.status ?? err?.status;
  out.code = body?.code;
  out.details = body?.details || [];
  return out;
}

// Texto para mostrar: mensaje + detalle de validación (campo: mensaje)
export function errorText(err) {
  const details = (err?.details || []).filter((d) => d.field).map((d) => `${d.field}: ${d.message}`);
  return [err?.message, ...details].filter(Boolean).join(' · ');
}