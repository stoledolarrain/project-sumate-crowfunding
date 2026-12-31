const express = require("express");
const router = express.Router();
const favoritosController = require("../controllers/favoritosController");
const { requiereSesion } = require("../middlewares/auth");

router.use(requiereSesion);

router.post("/toggle", favoritosController.toggleFavorito);
router.get("/check/:proyecto_id", favoritosController.verificarFavorito);
router.get("/mios", favoritosController.misFavoritos);

module.exports = router;
