const express = require('express');
const router = express.Router();
const usuariosController = require('../controllers/usuarios.controller');
const { autenticar } = require('../middleware/auth');

router.post('/registrar', usuariosController.registrarPaciente);
router.post('/login', usuariosController.login);

module.exports = router;