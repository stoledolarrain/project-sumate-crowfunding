const multer = require("multer");

exports.rutaNoEncontrada = (req, res) =>
  res.status(404).json({ message: "Ruta no encontrada" });

exports.manejarErrores = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Cada imagen puede pesar como máximo 5 MB"
        : "No se pudieron procesar las imágenes enviadas";
    return res.status(400).json({ message });
  }

  // HttpError y errores de body-parser (JSON inválido, cuerpo muy grande).
  if (err.status >= 400 && err.status < 500) {
    const message = err.type ? "La petición no es válida" : err.message;
    return res.status(err.status).json({ message });
  }

  console.error(err);
  res.status(500).json({ message: "Error interno del servidor" });
};
