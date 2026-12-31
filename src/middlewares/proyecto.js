const db = require("../dbConnection/connection");
const HttpError = require("../utils/HttpError");

const esDueno = (req) => req.usuario?.id === req.proyecto.usuario_id;
const esAdmin = (req) => req.usuario?.rol === "admin";

async function cargar(req) {
  const [filas] = await db.query("SELECT * FROM proyectos WHERE id = ?", [req.params.id]);
  if (filas.length === 0) throw new HttpError(404, "Proyecto no encontrado");
  req.proyecto = filas[0];
}

// Un proyecto sin publicar solo existe para su dueño y los administradores.
exports.proyectoVisible = async (req, res, next) => {
  await cargar(req);
  if (req.proyecto.estado_aprobacion !== "publicado" && !esDueno(req) && !esAdmin(req)) {
    throw new HttpError(404, "Proyecto no encontrado");
  }
  req.puedeGestionar = esDueno(req) || esAdmin(req);
  next();
};

exports.requiereDueno = async (req, res, next) => {
  await cargar(req);
  if (!esDueno(req)) throw new HttpError(403, "Este proyecto no te pertenece");
  next();
};

exports.requiereDuenoOAdmin = async (req, res, next) => {
  await cargar(req);
  if (!esDueno(req) && !esAdmin(req)) {
    throw new HttpError(403, "Este proyecto no te pertenece");
  }
  next();
};
