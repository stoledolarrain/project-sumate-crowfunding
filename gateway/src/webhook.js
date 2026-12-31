import crypto from 'crypto';
import dotenv from 'dotenv';
import { getPool } from './db.js';

dotenv.config();

const ENDPOINT = process.env.CONFIRMATION_HOOK_ENDPOINT;
const SECRETO = process.env.WEBHOOK_SECRET;
const INTERVALO_REINTENTO_MS = 15000;

if (!SECRETO) {
  throw new Error('Falta la variable de entorno WEBHOOK_SECRET');
}
if (process.env.NODE_ENV === 'production' && (SECRETO.length < 32 || SECRETO.startsWith('solo-desarrollo'))) {
  throw new Error('WEBHOOK_SECRET debe ser un valor aleatorio de al menos 32 caracteres');
}

function firmar(cuerpo) {
  const t = Math.floor(Date.now() / 1000);
  const v1 = crypto.createHmac('sha256', SECRETO).update(`${t}.${cuerpo}`).digest('hex');
  return `t=${t},v1=${v1}`;
}

// Avisa al comercio que un pago fue confirmado. Si falla, el pago queda con
// notificado = 0 y se vuelve a intentar más tarde.
export async function notificarPago(pago) {
  if (!ENDPOINT) return;

  const cuerpo = JSON.stringify({
    id: pago.id,
    monto: Number(pago.monto),
    fechaPago: pago.fechaPago
  });

  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Signature': firmar(cuerpo) },
      body: cuerpo,
      signal: AbortSignal.timeout(5000)
    });

    // 404 y 409 son rechazos definitivos: repetir el aviso no los cambia.
    const definitivo = response.status === 404 || response.status === 409;
    if (!response.ok) {
      console.error(`Webhook del pago ${pago.id}: HTTP ${response.status} ${await response.text()}`);
    }
    if (response.ok || definitivo) {
      await getPool().query('UPDATE pagos SET notificado = 1 WHERE id = ?', [pago.id]);
    }
  } catch (err) {
    console.error(`Webhook del pago ${pago.id}: ${err.message}`);
  }
}

export function iniciarReintentos() {
  const revisar = async () => {
    try {
      const [pagos] = await getPool().query(
        "SELECT * FROM pagos WHERE estado = 'CONFIRMED' AND notificado = 0 ORDER BY fechaPago LIMIT 50"
      );
      for (const pago of pagos) await notificarPago(pago);
    } catch (err) {
      console.error('Error reintentando webhooks:', err.message);
    }
    setTimeout(revisar, INTERVALO_REINTENTO_MS);
  };
  setTimeout(revisar, INTERVALO_REINTENTO_MS);
}
