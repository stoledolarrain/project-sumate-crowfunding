const db = require("../dbConnection/connection");
const HttpError = require("../utils/HttpError");
const { firmaValida } = require("../utils/firmaWebhook");
const { GATEWAY_URL, WEBHOOK_SECRET } = require("../config/env");

const MONTO_MINIMO = 1;
const MONTO_MAXIMO = 1000000;

exports.crearIntencionPago = async (req, res) => {
  const { proyecto_id } = req.body || {};
  const monto = Math.round(Number(req.body?.monto) * 100) / 100;

  if (!proyecto_id) throw new HttpError(400, "Faltan datos obligatorios");
  if (!(monto >= MONTO_MINIMO && monto <= MONTO_MAXIMO)) {
    throw new HttpError(400, `El monto debe estar entre Bs ${MONTO_MINIMO} y Bs ${MONTO_MAXIMO}`);
  }

  const [proyectos] = await db.query(
    `SELECT id FROM proyectos
     WHERE id = ? AND estado_aprobacion = 'publicado'
       AND estado_campana NOT IN ('en_pausa', 'finalizada')`,
    [proyecto_id]
  );
  if (proyectos.length === 0) {
    throw new HttpError(409, "Esta campaña no está recibiendo donaciones en este momento");
  }

  let pago;
  try {
    const response = await fetch(`${GATEWAY_URL}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ monto }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    pago = await response.json();
  } catch (error) {
    console.error("Error creando el pago en el gateway:", error.message);
    throw new HttpError(502, "No se pudo conectar con la pasarela de pagos");
  }

  await db.query(
    "INSERT INTO pagos (id, usuario_id, proyecto_id, monto) VALUES (?, ?, ?, ?)",
    [pago.id, req.usuario.id, proyectos[0].id, monto]
  );

  res.status(201).json({ payment_id: pago.id, qr_url: pago.qr });
};

exports.consultarEstado = async (req, res) => {
  const [pagos] = await db.query(
    "SELECT id, estado, monto FROM pagos WHERE id = ? AND usuario_id = ?",
    [req.params.id, req.usuario.id]
  );
  if (pagos.length === 0) throw new HttpError(404, "Pago no encontrado");
  res.json(pagos[0]);
};

exports.recibirWebhook = async (req, res) => {
  if (!firmaValida(req.get("X-Signature"), req.rawBody, WEBHOOK_SECRET)) {
    throw new HttpError(401, "Firma inválida");
  }

  const { id, monto } = req.body;

  const procesado = await db.transaccion(async (conn) => {
    // El bloqueo hace que dos avisos simultáneos del mismo pago se procesen en
    // orden: el segundo ya lo encuentra confirmado.
    const [pagos] = await conn.query("SELECT * FROM pagos WHERE id = ? FOR UPDATE", [id]);
    const pago = pagos[0];

    if (!pago) throw new HttpError(404, "Pago desconocido");
    if (pago.estado === "confirmado") return false;
    if (Number(monto) !== Number(pago.monto)) {
      throw new HttpError(409, "El monto no coincide con el pago registrado");
    }

    // El proyecto se actualiza antes de insertar la donación: así se toma de
    // entrada el bloqueo exclusivo y dos donaciones al mismo proyecto no se
    // bloquean entre sí. MySQL evalúa las asignaciones de izquierda a derecha,
    // por lo que la segunda ya usa el monto actualizado.
    await conn.query(
      `UPDATE proyectos
       SET monto_recaudado = monto_recaudado + ?,
           estado_campana = IF(monto_recaudado >= meta_financiera, 'finalizada', estado_campana)
       WHERE id = ?`,
      [pago.monto, pago.proyecto_id]
    );
    await conn.query(
      "INSERT INTO donaciones (usuario_id, proyecto_id, monto, pago_id) VALUES (?, ?, ?, ?)",
      [pago.usuario_id, pago.proyecto_id, pago.monto, pago.id]
    );
    await conn.query(
      "UPDATE pagos SET estado = 'confirmado', confirmado_en = NOW() WHERE id = ?",
      [pago.id]
    );
    return true;
  });

  res.json({
    message: procesado ? "Donación registrada correctamente" : "Pago ya procesado anteriormente",
  });
};
