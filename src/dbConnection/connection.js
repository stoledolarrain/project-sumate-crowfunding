require("dotenv").config();
const mysql = require("mysql2/promise");

const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  charset: "utf8mb4",
  // Un objeto recibido en el JSON se trata como texto y no como fragmento de SQL.
  stringifyObjects: true,
  // MySQL 8 entrega su clave pública sin TLS. Es aceptable en la red interna de
  // Docker, pero en producción se debe conectar con TLS.
  allowPublicKeyRetrieval: process.env.NODE_ENV !== "production",
});

// Ejecuta fn dentro de una transacción: confirma si termina bien y revierte
// si lanza un error.
db.transaccion = async (fn) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const resultado = await fn(conn);
    await conn.commit();
    return resultado;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

module.exports = db;
