import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const {
  DB_HOST,
  DB_PORT,
  DB_USER,
  DB_PASSWORD,
  DB_NAME
} = process.env;

let pool;

export async function initDB() {
  try {
    pool = mysql.createPool({
      host: DB_HOST,
      port: Number(DB_PORT) || 3306,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      // MySQL 8 entrega su clave pública sin TLS. Es aceptable en la red interna de
      // Docker, pero en producción se debe conectar con TLS.
      allowPublicKeyRetrieval: process.env.NODE_ENV !== 'production',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    // Crear tabla si no existe
    const createSql = `CREATE TABLE IF NOT EXISTS pagos (
      id CHAR(36) PRIMARY KEY,
      fechaRegistro DATETIME NOT NULL,
      monto DECIMAL(10,2) NOT NULL,
      estado VARCHAR(20) NOT NULL,
      fechaPago DATETIME NULL,
      notificado TINYINT(1) NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;

    const conn = await pool.getConnection();
    await conn.query(createSql);

    // Tablas creadas antes de que existiera la columna notificado
    const [columnas] = await conn.query("SHOW COLUMNS FROM pagos LIKE 'notificado'");
    if (columnas.length === 0) {
      await conn.query('ALTER TABLE pagos ADD COLUMN notificado TINYINT(1) NOT NULL DEFAULT 0');
      await conn.query("UPDATE pagos SET notificado = 1 WHERE estado = 'CONFIRMED'");
    }
    conn.release();
    console.log('Tabla pagos verificada.');
  } catch (err) {
    console.error('Error inicializando DB:', err.message);
    throw err;
  }
}

export function getPool() {
  if (!pool) {
    throw new Error('Pool de DB no inicializado. Llama initDB primero.');
  }
  return pool;
}
