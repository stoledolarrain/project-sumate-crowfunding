const crypto = require("crypto");
const nodemailer = require("nodemailer");
const db = require("../dbConnection/connection");
const HttpError = require("../utils/HttpError");
const { hashPassword, compararPassword, errorPassword } = require("../utils/password");
const { iniciarSesion, cerrarSesion } = require("../middlewares/auth");
const { APP_URL } = require("../config/env");

let transporter;
async function initNodemailer() {
  try {
    let testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  } catch (error) {
    console.error("Error configurando correo:", error);
  }
}
initNodemailer();

exports.register = async (req, res) => {
  const { nombre, email, password } = req.body || {};

  if (!nombre || !email || !password) {
    throw new HttpError(400, "Todos los campos son obligatorios");
  }
  const error = errorPassword(password);
  if (error) throw new HttpError(400, error);

  const codigo = crypto.randomBytes(24).toString("hex");

  try {
    await db.query(
      "INSERT INTO usuarios (nombre_completo, email, password, rol, es_valido, codigo_validacion) VALUES (?, ?, ?, 'usuario', 0, ?)",
      [nombre, email, await hashPassword(password), codigo]
    );
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") throw new HttpError(400, "El correo ya está registrado");
    throw err;
  }

  let previewUrl = "#";
  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: "<no-reply@crowdfundingsumate.com>",
        to: email,
        subject: "Activa tu cuenta",
        html: `<a href="${APP_URL}/api/auth/activar/${codigo}">ACTIVAR MI CUENTA</a>`,
      });
      previewUrl = nodemailer.getTestMessageUrl(info);
      console.log("CORREO ENVIADO: %s", previewUrl);
    } catch (err) {
      // La cuenta ya se creó: que falle el correo no debe anular el registro.
      console.error("Error enviando correo de activación:", err.message);
    }
  }

  res.json({
    message: "Registro exitoso. Revisa la consola o este link.",
    emailPreview: previewUrl,
  });
};

exports.activar = async (req, res) => {
  // El código se borra al usarlo: cada enlace sirve una sola vez.
  const [result] = await db.query(
    "UPDATE usuarios SET es_valido = 1, codigo_validacion = NULL WHERE codigo_validacion = ?",
    [req.params.codigo]
  );

  const exito = result.affectedRows > 0;
  const titulo = exito ? "Cuenta activada" : "Enlace inválido o expirado";
  const mensaje = exito
    ? "Tu cuenta fue verificada correctamente. Ya puedes iniciar sesión y usar todas las funciones de Súmate."
    : "No pudimos validar este enlace. Es posible que la cuenta ya esté activa o que el código no sea válido.";

  res.status(exito ? 200 : 400).send(`<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${titulo} | Súmate</title>
    <link rel="stylesheet" href="/css/style.css" />
    <style>
      body { justify-content: center; align-items: center; padding: 20px; }
      .act-card {
        width: 100%; max-width: 440px; background: #fff; border: 1px solid #ece3db;
        border-radius: 20px; padding: 36px 28px; text-align: center;
        box-shadow: 0 14px 32px rgba(31, 25, 22, 0.08);
      }
      .act-logo { width: 52px; height: 52px; margin: 0 auto 16px; object-fit: contain; }
      .act-title { font-size: 1.5rem; font-weight: 800; color: ${exito ? "#146c46" : "#b42b20"}; margin-bottom: 10px; }
      .act-msg { font-size: 0.95rem; color: #5c524c; line-height: 1.6; margin-bottom: 24px; }
      .act-btn {
        display: inline-flex; justify-content: center; align-items: center; width: 100%;
        min-height: 48px; border-radius: 10px; text-decoration: none; font-weight: 700;
        background: linear-gradient(135deg, #c84304 0%, #f47f11 100%); color: #fff;
      }
    </style>
  </head>
  <body>
    <main class="act-card">
      <img src="/img/logos/sumateLogo500x500.png" alt="Logo Súmate" class="act-logo" />
      <h1 class="act-title">${titulo}</h1>
      <p class="act-msg">${mensaje}</p>
      <a href="/login.html" class="act-btn">Ir a iniciar sesión</a>
    </main>
  </body>
</html>`);
};

exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    throw new HttpError(400, "Ingresa tu correo y contraseña");
  }

  const [usuarios] = await db.query("SELECT * FROM usuarios WHERE email = ?", [email]);
  const usuario = usuarios[0];
  const coincide = await compararPassword(password, usuario?.password);

  if (!usuario || !coincide) {
    throw new HttpError(401, "Correo o contraseña incorrectos");
  }
  if (!usuario.es_valido) {
    throw new HttpError(
      403,
      "Tu cuenta no está activa. Por favor revisa tu correo para validarla."
    );
  }

  iniciarSesion(res, usuario);
  res.json({
    message: "Login exitoso",
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre_completo,
      email: usuario.email,
      rol: usuario.rol,
    },
  });
};

exports.logout = (req, res) => {
  cerrarSesion(res);
  res.json({ message: "Sesión cerrada" });
};
