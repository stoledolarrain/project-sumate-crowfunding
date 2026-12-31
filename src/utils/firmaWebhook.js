const crypto = require("crypto");

const TOLERANCIA_SEGUNDOS = 5 * 60;

// Cabecera esperada: "t=<unix>,v1=<hmac-sha256 de `${t}.${cuerpo}`>".
exports.firmaValida = (cabecera, cuerpo, secreto) => {
  const partes = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(cabecera || "");
  if (!partes || !cuerpo) return false;

  const [, t, firma] = partes;
  if (Math.abs(Date.now() / 1000 - Number(t)) > TOLERANCIA_SEGUNDOS) return false;

  const esperada = crypto
    .createHmac("sha256", secreto)
    .update(`${t}.`)
    .update(cuerpo)
    .digest();
  return crypto.timingSafeEqual(esperada, Buffer.from(firma, "hex"));
};
