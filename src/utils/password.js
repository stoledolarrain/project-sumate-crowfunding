const bcrypt = require("bcryptjs");

const RONDAS = 10;
const MIN_CARACTERES = 6;
const MAX_BYTES = 72; // bcrypt ignora todo lo que pase de 72 bytes

// Hash de relleno: permite que el login tarde lo mismo exista o no el correo.
const HASH_RELLENO = bcrypt.hashSync("relleno", RONDAS);

exports.hashPassword = (password) => bcrypt.hash(password, RONDAS);

exports.compararPassword = (password, hash) =>
  bcrypt.compare(password, hash || HASH_RELLENO);

exports.errorPassword = (password) => {
  if (typeof password !== "string" || password.length < MIN_CARACTERES) {
    return `La contraseña debe tener al menos ${MIN_CARACTERES} caracteres`;
  }
  if (Buffer.byteLength(password) > MAX_BYTES) {
    return "La contraseña es demasiado larga";
  }
  return null;
};
