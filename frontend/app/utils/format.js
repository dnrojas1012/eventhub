// Formatos para mostrar fechas, precios y estados en español y en hora de Costa Rica.
const TZ = 'America/Costa_Rica';

export function formatDate(value, withTime = true) {
  if (!value) return '';
  const opts = withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'long' };
  return new Date(value).toLocaleString('es-CR', { timeZone: TZ, ...opts });
}

// Supuesto: los precios están en colones. 0 = gratis.
export function formatPrice(value) {
  if (!value) return 'Gratis';
  return `₡${Number(value).toLocaleString('es-CR')}`;
}

// Para <input type="datetime-local">: Date -> "2026-12-20T19:00" en la hora del navegador
export function toLocalInput(value) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// "2026-12-20T19:00" (hora local del navegador) -> ISO 8601 con zona, que es lo que espera la API
export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : undefined);

const LABELS = {
  DRAFT: 'Borrador', PUBLISHED: 'Publicado', CANCELLED: 'Cancelado',
  CONFIRMED: 'Confirmada', VALID: 'Válida', USED: 'Usada',
  VISIBLE: 'Visible', HIDDEN: 'Oculta',
  ATTENDEE: 'Asistente', ORGANIZER: 'Organizador', ADMIN: 'Administrador',
};
export const label = (value) => LABELS[value] || value;