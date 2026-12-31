const db = require("./connection");
const { hashPassword } = require("../utils/password");

// db/*.sql solo se ejecuta al crear el volumen de MySQL. Estas migraciones
// actualizan las bases que ya existían y se pueden repetir sin efectos.
async function migrar() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS pagos (
      id CHAR(36) PRIMARY KEY,
      usuario_id INT NOT NULL,
      proyecto_id INT NOT NULL,
      monto DECIMAL(10, 2) NOT NULL,
      estado ENUM('pendiente', 'confirmado') NOT NULL DEFAULT 'pendiente',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      confirmado_en DATETIME NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
      FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
    )
  `);

  const [columnas] = await db.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = 'donaciones' AND column_name = 'pago_id'`
  );
  if (columnas.length === 0) {
    await db.query(`
      ALTER TABLE donaciones
        ADD COLUMN pago_id CHAR(36) NULL UNIQUE,
        ADD FOREIGN KEY (pago_id) REFERENCES pagos(id)
    `);
    console.log("Migración: donaciones.pago_id agregada");
  }

  const [usuarios] = await db.query(
    "SELECT id, password FROM usuarios WHERE password NOT REGEXP '^[$]2[aby][$][0-9]{2}[$].{53}$'"
  );
  for (const usuario of usuarios) {
    // La condición sobre password evita pisar un cambio simultáneo.
    await db.query("UPDATE usuarios SET password = ? WHERE id = ? AND password = ?", [
      await hashPassword(usuario.password),
      usuario.id,
      usuario.password,
    ]);
  }
  if (usuarios.length > 0) {
    console.log(`Migración: ${usuarios.length} contraseñas cifradas con bcrypt`);
  }
}

module.exports = migrar;
