const express = require('express');
const router = express.Router();
const pagosController = require('../controllers/pagos.controller');
const { autenticar } = require('../middleware/auth');

// Webhook de Wompi debe ser público (lo llama Wompi externamente)
router.post('/webhook/wompi', pagosController.webhookWompi);

// Las demás rutas requieren autenticación
router.use(autenticar);

router.post('/crear', pagosController.crearPago);
router.get('/paciente/:id_paciente', pagosController.getPagosPaciente);
router.get('/:id_pago', pagosController.getPagoPorId);
router.get('/wompi/:wompi_transaction_id', pagosController.getEstadoWompi);
router.put('/actualizar-estado/:id_pago', pagosController.actualizarEstado);
router.post('/simular-aprobacion/:id_pago', pagosController.simularAprobacion);
router.get('/calcular-horario/:id_especialista/:fecha', pagosController.calcularHorarioExtra);
router.post('/agendar-cita', pagosController.agendarCitaPostPago);

module.exports = router;