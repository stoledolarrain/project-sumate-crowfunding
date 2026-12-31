require("dotenv").config();

const esProduccion = process.env.NODE_ENV === "production";

// Los secretos no tienen valor por defecto en el código. En producción se
// rechazan además los valores de desarrollo que trae docker-compose.yml.
function leerSecreto(nombre) {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable de entorno ${nombre}`);
  }
  if (esProduccion && (valor.length < 32 || valor.startsWith("solo-desarrollo"))) {
    throw new Error(`${nombre} debe ser un valor aleatorio de al menos 32 caracteres`);
  }
  return valor;
}

module.exports = {
  esProduccion,
  PORT: process.env.PORT || 3000,
  APP_URL: (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""),
  GATEWAY_URL: (process.env.GATEWAY_URL || "http://localhost:3001").replace(/\/$/, ""),
  JWT_SECRET: leerSecreto("JWT_SECRET"),
  WEBHOOK_SECRET: leerSecreto("WEBHOOK_SECRET"),
};
