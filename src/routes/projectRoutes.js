const express = require("express");
const router = express.Router();
const projectController = require("../controllers/projectController");
const donacionesController = require("../controllers/donacionesController");
const upload = require("../utils/multerConfig");
const { sesionOpcional, requiereSesion, requiereAdmin } = require("../middlewares/auth");
const {
  proyectoVisible,
  requiereDueno,
  requiereDuenoOAdmin,
} = require("../middlewares/proyecto");

const editUpload = upload.fields([
  { name: "imagen1", maxCount: 1 },
  { name: "imagen2", maxCount: 1 },
  { name: "imagen3", maxCount: 1 },
  { name: "imagen4", maxCount: 1 },
]);

router.get("/", projectController.listarProyectos);
router.get("/mios", requiereSesion, projectController.misProyectos);
router.get("/admin/todos", requiereAdmin, projectController.listarTodosLosProyectos);
router.put("/admin/estado/:id", requiereAdmin, projectController.cambiarEstado);

// Los permisos van antes de multer para no guardar archivos de quien no puede subirlos.
router.post(
  "/",
  requiereSesion,
  upload.array("imagenes", 4),
  projectController.crearProyecto
);
router.put("/campana/:id", requiereSesion, requiereDueno, projectController.cambiarEstadoCampana);
router.put("/:id/enviar-revision", requiereSesion, requiereDueno, projectController.enviarARevision);
router.get("/:id/donantes", sesionOpcional, proyectoVisible, donacionesController.donantes);
router.get("/:id", sesionOpcional, proyectoVisible, projectController.obtenerProyecto);
router.put(
  "/:id",
  requiereSesion,
  requiereDueno,
  projectController.verificarEditable,
  editUpload,
  projectController.editarProyecto
);
router.delete("/:id", requiereSesion, requiereDuenoOAdmin, projectController.eliminarProyecto);

module.exports = router;
