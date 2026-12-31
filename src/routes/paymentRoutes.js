const express = require("express");
const router = express.Router();
const paymentController = require("../controllers/paymentController");
const { requiereSesion } = require("../middlewares/auth");

router.post("/crear", requiereSesion, paymentController.crearIntencionPago);
router.get("/estado/:id", requiereSesion, paymentController.consultarEstado);

// Lo llama el gateway; se autentica con la firma HMAC, no con sesión.
router.post("/webhook", paymentController.recibirWebhook);

module.exports = router;
