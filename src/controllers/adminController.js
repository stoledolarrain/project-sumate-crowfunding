const db = require("../dbConnection/connection");
const HttpError = require("../utils/HttpError");
const { hashPassword, errorPassword } = require("../utils/password");

function validarPassword(password) {
  const error = errorPassword(password);
  if (error) throw new HttpError(400, error);
}

function traducirDuplicado(err) {
  if (err.code === "ER_DUP_ENTRY") throw new HttpError(400, "El correo ya está registrado");
  throw err;
}

exports.listarAdmins = async (req, res) => {
  const [results] = await db.query(
    "SELECT id, nombre_completo, email, fecha_registro FROM usuarios WHERE rol = 'admin'"
  );
  res.json(results);
};

exports.crearAdmin = async (req, res) => {
  const { nombre, email, password } = req.body || {};
  if (!nombre || !email || !password) {
    throw new HttpError(400, "Todos los campos son obligatorios");
  }
  validarPassword(password);

  await db
    .query(
      "INSERT INTO usuarios (nombre_completo, email, password, rol, es_valido) VALUES (?, ?, ?, 'admin', 1)",
      [nombre, email, await hashPassword(password)]
    )
    .catch(traducirDuplicado);
  res.json({ message: "Administrador creado exitosamente" });
};

exports.editarAdmin = async (req, res) => {
  const { nombre, email, password } = req.body || {};
  if (!nombre || !email) throw new HttpError(400, "Nombre y correo son obligatorios");

  const campos = ["nombre_completo = ?", "email = ?"];
  const params = [nombre, email];
  if (password) {
    validarPassword(password);
    campos.push("password = ?");
    params.push(await hashPassword(password));
  }

  const [result] = await db
    .query(`UPDATE usuarios SET ${campos.join(", ")} WHERE id = ? AND rol = 'admin'`, [
      ...params,
      req.params.id,
    ])
    .catch(traducirDuplicado);
  if (result.affectedRows === 0) throw new HttpError(404, "Administrador no encontrado");
  res.json({ message: "Administrador actualizado" });
};

// Como nadie puede eliminarse a sí mismo, siempre queda al menos un administrador.
exports.eliminarAdmin = async (req, res) => {
  if (Number(req.params.id) === req.usuario.id) {
    throw new HttpError(400, "No puedes eliminar tu propia cuenta");
  }

  try {
    const [result] = await db.query("DELETE FROM usuarios WHERE id = ? AND rol = 'admin'", [
      req.params.id,
    ]);
    if (result.affectedRows === 0) throw new HttpError(404, "Administrador no encontrado");
  } catch (err) {
    if (err.code === "ER_ROW_IS_REFERENCED_2") {
      throw new HttpError(
        409,
        "No se puede eliminar este administrador porque tiene proyectos, favoritos o donaciones asociadas"
      );
    }
    throw err;
  }
  res.json({ message: "Administrador eliminado" });
};
