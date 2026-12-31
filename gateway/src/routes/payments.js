import { Router } from 'express';
import { randomUUID } from 'crypto';
import QRCode from 'qrcode';
import { getPool } from '../db.js';
import { notificarPago } from '../webhook.js';

const router = Router();

// La app principal cuenta con este plazo para saber cuándo un pago pendiente ya
// no puede confirmarse (MINUTOS_PAGO_EN_CURSO en projectController.js).
const MINUTOS_VIGENCIA = 15;

// Crear pago
router.post('/', async (req, res) => {
  try {
    const { monto } = req.body;
    if (typeof monto !== 'number' || !(monto > 0)) {
      return res.status(400).json({ error: 'monto debe ser un número mayor a 0' });
    }
    const id = randomUUID();
    const fechaRegistro = new Date();
    const estado = 'PENDING';

    const sql = 'INSERT INTO pagos (id, fechaRegistro, monto, estado, fechaPago) VALUES (?,?,?,?,?)';
    const params = [
      id,
      formatDateTime(fechaRegistro),
      monto,
      estado,
      null
    ];
    const publicUrl = process.env.PUBLIC_URL || '';
    const pool = getPool();
    await pool.query(sql, params);
    res.status(201).json({ id, estado, qr :  `${publicUrl}payments/qr/${id}` });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'identifier ya existe' });
    }
    console.error(err);
    res.status(500).json({ error: 'Error creando pago' });
  }
});

// Confirmar pago
router.post('/:id/confirm', async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();
    const pago = await fetchById(pool, id);
    if (!pago) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    if (pago.estado === 'PENDING' && estaVencido(pago)) {
      return res.status(410).json({ error: 'El pago expiró. Genera un nuevo código.' });
    }

    // Solo la petición que cambia el estado envía el aviso
    const [result] = await pool.query(
      "UPDATE pagos SET estado = 'CONFIRMED', fechaPago = ? WHERE id = ? AND estado = 'PENDING'",
      [formatDateTime(new Date()), id]
    );
    const confirmado = await fetchById(pool, id);
    if (result.affectedRows > 0) {
      await notificarPago(confirmado);
    }

    res.json(confirmado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error confirmando pago' });
  }
});

// Obtener pago por id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();
    const pago = await fetchById(pool, id);
    if (!pago) return res.status(404).json({ error: 'Pago no encontrado' });
    res.json(pago);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error consultando pago' });
  }
});

// Generar código QR con el ID del pago a partir del identifier
router.get('/qr/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM pagos WHERE id=?', [id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }

    const pago = deserialize(rows[0]);
    const qrBuffer = await QRCode.toBuffer(pago.id, { type: 'png' });
    
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `inline; filename="qr-${pago.id}.png"`);
    res.send(qrBuffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error generando código QR' });
  }
});

function estaVencido(pago) {
  return Date.now() - new Date(pago.fechaRegistro).getTime() > MINUTOS_VIGENCIA * 60 * 1000;
}

function formatDateTime(date) {
  // YYYY-MM-DD HH:MM:SS
  const pad = (n) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

async function fetchById(pool, id) {
  const [rows] = await pool.query('SELECT * FROM pagos WHERE id=?', [id]);
  if (rows.length === 0) return null;
  return deserialize(rows[0]);
}

function deserialize(row) {
  return {
    id: row.id,
    fechaRegistro: row.fechaRegistro,
    monto: Number(row.monto),
    estado: row.estado,
    fechaPago: row.fechaPago
  };
}

export default router;
