// Envía un correo sin que un fallo del correo deshaga la operación principal
async function notify(send) {
  try {
    await send();
  } catch (err) {
    console.error('No se pudo enviar el correo:', err.message);
  }
}

module.exports = notify;