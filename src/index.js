const express = require("express");
const cookieParser = require("cookie-parser");
const path = require("path");

const { PORT } = require("./config/env");
const migrar = require("./dbConnection/migrations");
const { rutaNoEncontrada, manejarErrores } = require("./middlewares/errores");

const app = express();

app.use(
  express.json({
    // El webhook verifica la firma sobre el cuerpo exacto que se recibió.
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(cookieParser());

app.use(express.static(path.join(__dirname, "public")));

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/projects", require("./routes/projectRoutes"));
app.use("/api/favoritos", require("./routes/favoritosRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/pagos", require("./routes/paymentRoutes"));
app.use("/api/donaciones", require("./routes/donacionesRoutes"));

app.use(rutaNoEncontrada);
app.use(manejarErrores);

migrar()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("No se pudo preparar la base de datos:", err.message);
    process.exit(1);
  });
