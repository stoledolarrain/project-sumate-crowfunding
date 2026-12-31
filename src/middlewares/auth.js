const jwt = require("jsonwebtoken");
const db = require("../dbConnection/connection");
const HttpError = require("../utils/HttpError");
const { JWT_SECRET, esProduccion } = require("../config/env");

const COOKIE = "sumate_token";
const DURACION_SEGUNDOS = 8 * 60 * 60;

const opcionesCookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: esProduccion,
};

exports.iniciarSesion = (res, usuario) => {
  const token = jwt.sign({}, JWT_SECRET, {
    subject: String(usuario.id),
    expiresIn: DURACION_SEGUNDOS,
  });
  res.cookie(COOKIE, token, { ...opcionesCookie, maxAge: DURACION_SEGUNDOS * 1000 });
};

exports.cerrarSesion = (res) => res.clearCookie(COOKIE, opcionesCookie);

// El rol se lee de la BD en cada petición: si se elimina o degrada a un
// administrador, pierde el acceso sin esperar a que venza el token.
async function obtenerUsuario(req) {
  const token = req.cookies[COOKIE];
  if (!token) return null;

  let datos;
  try {
    datos = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return null;
  }

  const [filas] = await db.query(
    "SELECT id, nombre_completo, email, rol FROM usuarios WHERE id = ? AND es_valido = 1",
    [datos.sub]
  );
  return filas[0] || null;
}

// Para rutas públicas que muestran algo más a quien tiene sesión.
exports.sesionOpcional = async (req, res, next) => {
  req.usuario = await obtenerUsuario(req);
  next();
};

exports.requiereSesion = async (req, res, next) => {
  req.usuario = await obtenerUsuario(req);
  if (!req.usuario) throw new HttpError(401, "Inicia sesión para continuar");
  next();
};

const soloAdmin = (req, res, next) => {
  if (req.usuario.rol !== "admin") {
    throw new HttpError(403, "No tienes permiso para realizar esta acción");
  }
  next();
};

exports.requiereAdmin = [exports.requiereSesion, soloAdmin];
