const express = require('express');
const router = express.Router();
const citasController = require('../controllers/citas.controller');
const ordenesController = require('../controllers/ordenes.controller');
const { autenticar } = require('../middleware/auth');

router.use(autenticar);

router.get('/paciente/usuario/:id_usuario', citasController.getPacientePorUsuario);
router.get('/especialidades', citasController.getEspecialidades);
router.get('/especialistas/:id_especialidad', citasController.getEspecialistasPorEspecialidad);
router.post('/agendar', citasController.agendarCita);
router.get('/paciente/:id_paciente', citasController.getCitasPaciente);
router.put('/cancelar/:id_cita', citasController.cancelarCita);
router.put('/reprogramar/:id_cita', citasController.reprogramarCita);

router.get('/especialista/usuario/:id_usuario', citasController.getEspecialistaPorUsuario);
router.get('/especialista/:id_especialista', citasController.getCitasEspecialista);

router.get('/consulta/:id_cita', citasController.getConsultaPorCita);
router.post('/guardar/:id_cita', citasController.guardarHistoria);

router.get('/disponibilidad/dias/:id_especialista/:mes/:anio', citasController.getDiasDisponiblesMes);
router.get('/disponibilidad/horarios/:id_especialista/:fecha', citasController.getHorariosDisponibles);
router.get('/historia/pdf/:id_cita', citasController.generarPDFHistoria);

router.post('/ordenes/:id_cita', ordenesController.crearOrden);
router.get('/ordenes/cita/:id_cita', ordenesController.getOrdenesPorCita);
router.get('/ordenes/paciente/:id_paciente', ordenesController.getOrdenesPorPaciente);
router.delete('/ordenes/:id_orden', ordenesController.eliminarOrden);

module.exports = router;