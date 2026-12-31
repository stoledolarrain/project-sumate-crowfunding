const db = require("../dbConnection/connection");
const HttpError = require("../utils/HttpError");
const upload = require("../utils/multerConfig");

const ESTADOS_EDITABLES = ["borrador", "observado"];

// El gateway deja de aceptar un pago a los 15 minutos; pasado este margen, un
// pago pendiente ya no puede confirmarse y no impide eliminar el proyecto.
const MINUTOS_PAGO_EN_CURSO = 30;

const sinObservaciones = ({ observaciones_admin, ...proyecto }) => proyecto;

function errorDatosProyecto({ titulo, meta, fecha_limite }) {
  if (!titulo || !meta || !fecha_limite) return "Faltan datos obligatorios";
  if (!(Number(meta) > 0 && Number(meta) < 1e8)) return "La meta debe ser un monto válido mayor a 0";
  return null;
}

async function validarDatos(req) {
  const error = errorDatosProyecto(req.body || {});
  if (error) {
    await upload.descartar(req);
    throw new HttpError(400, error);
  }
}

exports.crearProyecto = async (req, res) => {
  await validarDatos(req);
  const { categoria_id, titulo, descripcion, meta, fecha_limite } = req.body;
  const imagenes = [0, 1, 2, 3].map((i) =>
    req.files?.[i] ? "/uploads/" + req.files[i].filename : null
  );

  const [result] = await db.query(
    `INSERT INTO proyectos
     (usuario_id, categoria_id, titulo, descripcion, meta_financiera, fecha_limite,
      imagen_url, imagen2_url, imagen3_url, imagen4_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.usuario.id, categoria_id, titulo, descripcion, meta, fecha_limite, ...imagenes]
  );
  res.json({ message: "Proyecto creado exitosamente", proyectoId: result.insertId });
};

exports.listarProyectos = async (req, res) => {
  const [results] = await db.query(`
    SELECT p.*, u.nombre_completo AS autor, c.nombre AS categoria
    FROM proyectos p
    JOIN usuarios u ON p.usuario_id = u.id
    JOIN categorias c ON p.categoria_id = c.id
    WHERE p.estado_aprobacion = 'publicado' AND p.estado_campana != 'en_pausa'
    ORDER BY p.created_at DESC
  `);
  res.json(results.map(sinObservaciones));
};

exports.obtenerProyecto = async (req, res) => {
  const [[extra]] = await db.query(
    `SELECT u.nombre_completo AS autor_nombre, c.nombre AS categoria
     FROM proyectos p
     JOIN usuarios u ON p.usuario_id = u.id
     LEFT JOIN categorias c ON p.categoria_id = c.id
     WHERE p.id = ?`,
    [req.proyecto.id]
  );
  const proyecto = { ...req.proyecto, ...extra };
  res.json(req.puedeGestionar ? proyecto : sinObservaciones(proyecto));
};

exports.listarTodosLosProyectos = async (req, res) => {
  const [results] = await db.query(`
    SELECT p.*, u.nombre_completo AS autor_nombre, c.nombre AS categoria
    FROM proyectos p
    JOIN usuarios u ON p.usuario_id = u.id
    LEFT JOIN categorias c ON p.categoria_id = c.id
    ORDER BY p.created_at DESC
  `);
  res.json(results);
};

exports.misProyectos = async (req, res) => {
  const [results] = await db.query(
    `SELECT p.*, c.nombre AS categoria
     FROM proyectos p
     LEFT JOIN categorias c ON p.categoria_id = c.id
     WHERE p.usuario_id = ?
     ORDER BY p.created_at DESC`,
    [req.usuario.id]
  );
  res.json(results);
};

// Moderación (administradores)
exports.cambiarEstado = async (req, res) => {
  const { nuevoEstado, observacion } = req.body || {};
  if (!["publicado", "observado", "rechazado"].includes(nuevoEstado)) {
    throw new HttpError(400, "Estado no válido");
  }
  if (nuevoEstado === "observado" && !observacion) {
    throw new HttpError(400, "Indica el motivo de la observación");
  }

  const [result] = await db.query(
    `UPDATE proyectos
     SET estado_aprobacion = ?, observaciones_admin = COALESCE(?, observaciones_admin)
     WHERE id = ? AND estado_aprobacion NOT IN ('publicado', 'rechazado')`,
    [nuevoEstado, observacion || null, req.params.id]
  );
  if (result.affectedRows === 0) {
    throw new HttpError(409, "El proyecto no existe o ya fue publicado o rechazado");
  }
  res.json({ message: `Estado actualizado a ${nuevoEstado}` });
};

exports.enviarARevision = async (req, res) => {
  const [result] = await db.query(
    "UPDATE proyectos SET estado_aprobacion = 'en_revision' WHERE id = ? AND estado_aprobacion IN (?)",
    [req.proyecto.id, ESTADOS_EDITABLES]
  );
  if (result.affectedRows === 0) {
    throw new HttpError(409, "Este proyecto no se puede enviar a revisión");
  }
  res.json({ message: "Proyecto enviado a revisión" });
};

exports.cambiarEstadoCampana = async (req, res) => {
  const { estado } = req.body || {};
  const origenes = {
    en_progreso: ["no_iniciada", "en_pausa"],
    en_pausa: ["en_progreso"],
  }[estado];
  if (!origenes) throw new HttpError(400, "Estado no válido");

  const [result] = await db.query(
    `UPDATE proyectos SET estado_campana = ?
     WHERE id = ? AND estado_aprobacion = 'publicado' AND estado_campana IN (?)`,
    [estado, req.proyecto.id, origenes]
  );
  if (result.affectedRows === 0) {
    throw new HttpError(409, "La campaña no se puede cambiar a ese estado");
  }
  res.json({ message: "Estado de campaña actualizado" });
};

exports.verificarEditable = (req, res, next) => {
  if (!ESTADOS_EDITABLES.includes(req.proyecto.estado_aprobacion)) {
    throw new HttpError(409, "Solo se pueden editar proyectos en borrador u observados");
  }
  next();
};

exports.editarProyecto = async (req, res) => {
  await validarDatos(req);
  const { titulo, descripcion, meta, fecha_limite, categoria_id } = req.body;

  const fields = [
    "titulo = ?",
    "descripcion = ?",
    "meta_financiera = ?",
    "fecha_limite = ?",
    "estado_aprobacion = 'en_revision'",
  ];
  const params = [titulo, descripcion, meta, fecha_limite];

  if (categoria_id) {
    fields.push("categoria_id = ?");
    params.push(categoria_id);
  }

  const columnas = {
    imagen1: "imagen_url",
    imagen2: "imagen2_url",
    imagen3: "imagen3_url",
    imagen4: "imagen4_url",
  };
  for (const [campo, columna] of Object.entries(columnas)) {
    const archivo = req.files?.[campo]?.[0];
    if (archivo) {
      fields.push(`${columna} = ?`);
      params.push("/uploads/" + archivo.filename);
    }
  }

  await db.query(`UPDATE proyectos SET ${fields.join(", ")} WHERE id = ?`, [
    ...params,
    req.proyecto.id,
  ]);
  res.json({ message: "Proyecto editado y enviado a revisión" });
};

exports.eliminarProyecto = async (req, res) => {
  const { id } = req.proyecto;

  await db.transaccion(async (conn) => {
    await conn.query("SELECT id FROM proyectos WHERE id = ? FOR UPDATE", [id]);

    const [donaciones] = await conn.query(
      "SELECT id FROM donaciones WHERE proyecto_id = ? LIMIT 1",
      [id]
    );
    if (donaciones.length > 0) {
      throw new HttpError(
        409,
        "No se puede eliminar un proyecto que ya tiene donaciones registradas."
      );
    }

    const [enCurso] = await conn.query(
      `SELECT id FROM pagos
       WHERE proyecto_id = ? AND created_at > NOW() - INTERVAL ? MINUTE LIMIT 1`,
      [id, MINUTOS_PAGO_EN_CURSO]
    );
    if (enCurso.length > 0) {
      throw new HttpError(
        409,
        "Hay una donación en curso para este proyecto. Intenta de nuevo en unos minutos."
      );
    }

    await conn.query("DELETE FROM pagos WHERE proyecto_id = ?", [id]);
    await conn.query("DELETE FROM proyectos WHERE id = ?", [id]);
  });

  res.json({ message: "Proyecto eliminado" });
};
