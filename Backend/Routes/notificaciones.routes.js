const express = require('express');
const router = express.Router();
const notificacionesController = require('../controllers/notificaciones.controller');
const { autenticar } = require('../middleware/auth');

router.use(autenticar);

router.get('/:id_usuario', notificacionesController.getNotificaciones);
router.put('/leer/:id_notificacion', notificacionesController.marcarLeida);
router.put('/leer-todas/:id_usuario', notificacionesController.marcarTodasLeidas);

module.exports = router;
