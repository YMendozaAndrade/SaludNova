const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

router.post('/recuperar', authController.solicitarRecuperacion);
router.post('/restablecer', authController.restablecerPassword);

module.exports = router;
