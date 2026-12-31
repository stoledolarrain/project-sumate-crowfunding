const express = require("express");
const router = express.Router();
const donacionesController = require("../controllers/donacionesController");
const { requiereSesion } = require("../middlewares/auth");

router.get("/mias", requiereSesion, donacionesController.misDonaciones);

module.exports = router;
