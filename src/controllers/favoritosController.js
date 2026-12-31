const db = require("../dbConnection/connection");
const HttpError = require("../utils/HttpError");

exports.toggleFavorito = async (req, res) => {
  const { proyecto_id } = req.body || {};
  if (!proyecto_id) throw new HttpError(400, "Faltan datos obligatorios");

  const [eliminado] = await db.query(
    "DELETE FROM favoritos WHERE usuario_id = ? AND proyecto_id = ?",
    [req.usuario.id, proyecto_id]
  );
  if (eliminado.affectedRows > 0) {
    return res.json({ message: "Eliminado de favoritos", esFavorito: false });
  }

  const [agregado] = await db.query(
    `INSERT INTO favoritos (usuario_id, proyecto_id)
     SELECT ?, id FROM proyectos WHERE id = ? AND estado_aprobacion = 'publicado'`,
    [req.usuario.id, proyecto_id]
  );
  if (agregado.affectedRows === 0) throw new HttpError(404, "Proyecto no encontrado");
  res.json({ message: "Agregado a favoritos", esFavorito: true });
};

exports.verificarFavorito = async (req, res) => {
  const [results] = await db.query(
    "SELECT id FROM favoritos WHERE usuario_id = ? AND proyecto_id = ?",
    [req.usuario.id, req.params.proyecto_id]
  );
  res.json({ esFavorito: results.length > 0 });
};

exports.misFavoritos = async (req, res) => {
  const [results] = await db.query(
    `SELECT p.*, u.nombre_completo AS autor, c.nombre AS categoria
     FROM favoritos f
     JOIN proyectos p ON p.id = f.proyecto_id
     JOIN usuarios u ON p.usuario_id = u.id
     LEFT JOIN categorias c ON p.categoria_id = c.id
     WHERE f.usuario_id = ? AND p.estado_aprobacion = 'publicado'
     ORDER BY f.fecha_guardado DESC`,
    [req.usuario.id]
  );
  res.json(results.map(({ observaciones_admin, ...proyecto }) => proyecto));
};
