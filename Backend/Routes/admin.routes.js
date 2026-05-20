const express = require('express');
const router = express.Router();
const usersController = require('../controllers/users.controller');
const availabilityController = require('../controllers/availability.controller');
const reportsController = require('../controllers/reports.controller');
const { autenticar, autorizar } = require('../middleware/auth');

router.use(autenticar);
router.use(autorizar(2));

router.get('/dashboard/stats', reportsController.getDashboardStats);

router.post('/usuario', usersController.crearUsuario);
router.get('/usuarios', usersController.getUsuarios);
router.put('/usuario/estado/:id_usuario', usersController.cambiarEstadoUsuario);
router.put('/usuario/:id_usuario', usersController.actualizarUsuario);
router.get('/usuario/buscar', usersController.buscarPaciente);
router.get('/departamentos', usersController.getDepartamentos);
router.get('/especialidades', usersController.getEspecialidades);

router.post('/especialista/duracion', availabilityController.actualizarDuracionConsulta);
router.get('/especialista/duracion/:id_especialista', availabilityController.getDuracionConsulta);
router.get('/especialista/disponibilidad/:id_especialista/:mes/:anio', availabilityController.getDisponibilidadEspecialista);
router.post('/especialista/disponibilidad', availabilityController.guardarDisponibilidad);

router.get('/reporte/citas', reportsController.getReporteCitasMensual);
router.get('/reporte/citas/pdf', reportsController.generarPDFCitas);
router.post('/reporte/citas/enviar', reportsController.enviarReporteCitasCorreo);
router.get('/reporte/pagos', reportsController.getReportePagos);
router.get('/reporte/pagos/pdf', reportsController.generarPDFPagos);
router.post('/reporte/enviar', reportsController.enviarReporteCorreo);

router.get('/historial', reportsController.getHistorialPaciente);
router.get('/historial/pdf/:id_historia', reportsController.getHistorialPdf);

module.exports = router;
