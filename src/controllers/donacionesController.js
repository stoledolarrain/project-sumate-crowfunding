const db = require("../dbConnection/connection");

const MAX_DONANTES = 20;

exports.misDonaciones = async (req, res) => {
  const [donaciones] = await db.query(
    `SELECT d.id, d.monto, d.fecha, d.pago_id,
            p.id AS proyecto_id, p.titulo, p.imagen_url, p.estado_campana,
            c.nombre AS categoria
     FROM donaciones d
     JOIN proyectos p ON d.proyecto_id = p.id
     LEFT JOIN categorias c ON p.categoria_id = c.id
     WHERE d.usuario_id = ?
     ORDER BY d.fecha DESC, d.id DESC`,
    [req.usuario.id]
  );
  res.json(donaciones);
};

// Lista pública: del donante solo se muestra el nombre y la inicial siguiente.
function nombrePublico(nombreCompleto) {
  const [nombre, siguiente] = nombreCompleto.trim().split(/\s+/);
  return siguiente ? `${nombre} ${[...siguiente][0].toUpperCase()}.` : nombre;
}

exports.donantes = async (req, res) => {
  const [[totales]] = await db.query(
    `SELECT COUNT(*) AS total_donaciones, COUNT(DISTINCT usuario_id) AS total_donantes
     FROM donaciones WHERE proyecto_id = ?`,
    [req.proyecto.id]
  );
  const [donaciones] = await db.query(
    `SELECT u.nombre_completo, d.monto, d.fecha
     FROM donaciones d
     JOIN usuarios u ON d.usuario_id = u.id
     WHERE d.proyecto_id = ?
     ORDER BY d.fecha DESC, d.id DESC
     LIMIT ?`,
    [req.proyecto.id, MAX_DONANTES]
  );

  res.json({
    ...totales,
    donaciones: donaciones.map(({ nombre_completo, monto, fecha }) => ({
      nombre: nombrePublico(nombre_completo),
      monto,
      fecha,
    })),
  });
};
