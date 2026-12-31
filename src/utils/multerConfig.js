const multer = require("multer");
const path = require("path");
const fs = require("fs/promises");
const HttpError = require("./HttpError");

const RUTA_DESTINO = path.join(__dirname, "../public/uploads");

// La extensión sale del tipo permitido y no del nombre original, para que
// nadie pueda subir un .html o .svg que el navegador ejecute.
const EXTENSIONES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const storage = multer.diskStorage({
  destination: RUTA_DESTINO,
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + EXTENSIONES[file.mimetype]);
  },
});

const fileFilter = (req, file, cb) => {
  if (EXTENSIONES[file.mimetype]) {
    cb(null, true);
  } else {
    cb(new HttpError(400, "Solo se permiten imágenes JPG, PNG, WEBP o GIF"));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Elimina los archivos de una petición que terminó siendo rechazada.
upload.descartar = async (req) => {
  const archivos = Array.isArray(req.files)
    ? req.files
    : Object.values(req.files || {}).flat();
  await Promise.allSettled(archivos.map((archivo) => fs.unlink(archivo.path)));
};

module.exports = upload;
