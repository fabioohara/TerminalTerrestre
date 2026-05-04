const express = require('express');
const router = express.Router();

const companyController = require('../controllers/companyController');
const driverController = require('../controllers/driverController');
const vehicleController = require('../controllers/vehicleController');
const ticketController = require('../controllers/ticketController');
const userController = require('../controllers/userController');
const reportController = require('../controllers/reportController');
const terminalController = require('../controllers/terminalController');
const notificationController = require('../controllers/notificationController');
const backupController = require('../controllers/backupController');
const arrivalPointController = require('../controllers/arrivalPointController');
const { authMiddleware, roleMiddleware } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { idParam } = require('../schemas/common');
const { ticketCodeParam, createTicketBody, validateTicketBody, voidTicketBody } = require('../schemas/tickets');
const { createUserBody, updateUserBody } = require('../schemas/users');
const { detailedReportQuery, incomeAnalyticsQuery } = require('../schemas/reports');
const { createArrivalPointBody, updateArrivalPointBody } = require('../schemas/arrivalPoints');
const { createFareRateBody, updateFareRateBody, computeFareBody } = require('../schemas/fareRates');
const fareRateController = require('../controllers/fareRateController');

// Todas estas rutas requieren autenticación
router.use(authMiddleware);

// Puntos de llegada (arriba del resto: listado para emitir ticket; CRUD admin)
router.get('/arrival-points', arrivalPointController.getAll);
router.get('/arrival-points/:id', roleMiddleware(['admin']), validate({ params: idParam }), arrivalPointController.getById);
router.post('/arrival-points', roleMiddleware(['admin']), validate({ body: createArrivalPointBody }), arrivalPointController.create);
router.put('/arrival-points/:id', roleMiddleware(['admin']), validate({ params: idParam, body: updateArrivalPointBody }), arrivalPointController.update);
router.delete('/arrival-points/:id', roleMiddleware(['admin']), validate({ params: idParam }), arrivalPointController.delete);
// Alias sin guion (por si proxy o cliente antiguo no resuelve bien el path)
router.get('/arrivalpoints', arrivalPointController.getAll);
router.post('/arrivalpoints', roleMiddleware(['admin']), validate({ body: createArrivalPointBody }), arrivalPointController.create);
router.put('/arrivalpoints/:id', roleMiddleware(['admin']), validate({ params: idParam, body: updateArrivalPointBody }), arrivalPointController.update);
router.delete('/arrivalpoints/:id', roleMiddleware(['admin']), validate({ params: idParam }), arrivalPointController.delete);

// Tarifario (solo admin)
router.get('/fare-rates', roleMiddleware(['admin']), fareRateController.getAll);
router.post('/fare-rates', roleMiddleware(['admin']), validate({ body: createFareRateBody }), fareRateController.create);
router.put('/fare-rates/:id', roleMiddleware(['admin']), validate({ params: idParam, body: updateFareRateBody }), fareRateController.update);
router.delete('/fare-rates/:id', roleMiddleware(['admin']), validate({ params: idParam }), fareRateController.delete);

// Rutas de Empresas
router.get('/companies', companyController.getAll);
router.get('/companies/:id', validate({ params: idParam }), companyController.getById);
router.post('/companies', companyController.create);
router.put('/companies/:id', validate({ params: idParam }), companyController.update);
router.delete('/companies/:id', validate({ params: idParam }), companyController.delete);

// Rutas de Conductores
router.get('/drivers', driverController.getAll);
router.get('/drivers/:id', validate({ params: idParam }), driverController.getById);
router.post('/drivers', driverController.create);
router.put('/drivers/:id', validate({ params: idParam }), driverController.update);
router.delete('/drivers/:id', validate({ params: idParam }), driverController.delete);

// Rutas de Vehículos
router.get('/vehicles', vehicleController.getAll);
router.get('/vehicles/:id', validate({ params: idParam }), vehicleController.getById);
router.post('/vehicles', vehicleController.create);
router.put('/vehicles/:id', validate({ params: idParam }), vehicleController.update);
router.delete('/vehicles/:id', validate({ params: idParam }), vehicleController.delete);

// Rutas de Tickets
router.get('/tickets', ticketController.getAll);
router.get('/tickets/:id', validate({ params: idParam }), ticketController.getById);
router.get('/tickets/code/:code', validate({ params: ticketCodeParam }), ticketController.getByCode);
router.post('/tickets/compute-fare', validate({ body: computeFareBody }), ticketController.computeFare);
router.post('/tickets', validate({ body: createTicketBody }), ticketController.create); // Emitir ticket
router.post('/tickets/validate', validate({ body: validateTicketBody }), ticketController.validate); // Marcar llegada (QR)
router.post('/tickets/void', roleMiddleware(['admin', 'cajero']), validate({ body: voidTicketBody }), ticketController.voidTicket); // Anular 

// Rutas de Usuarios (Solo Admin)
router.get('/users', roleMiddleware(['admin']), userController.getAll);
router.get('/users/:id', roleMiddleware(['admin']), validate({ params: idParam }), userController.getById);
router.post('/users', roleMiddleware(['admin']), validate({ body: createUserBody }), userController.create);
router.put('/users/:id', roleMiddleware(['admin']), validate({ params: idParam, body: updateUserBody }), userController.update);
router.delete('/users/:id', roleMiddleware(['admin']), validate({ params: idParam }), userController.delete);

// Rutas de Reportes y Dashboard (Admin y Contador)
router.get('/reports/dashboard', roleMiddleware(['admin', 'contador']), reportController.getDashboardStats);
router.get(
    '/reports/income',
    roleMiddleware(['admin', 'contador']),
    validate({ query: incomeAnalyticsQuery }),
    reportController.getIncomeAnalytics
);
router.get('/reports/detailed', validate({ query: detailedReportQuery }), reportController.getDetailedReport); // cajero también puede ver historial de hoy

// Rutas de Terminales
router.get('/terminals', terminalController.getAll); // todos los autenticados pueden listar
router.post('/terminals', roleMiddleware(['admin']), terminalController.create);
router.put('/terminals/:id', roleMiddleware(['admin']), validate({ params: idParam }), terminalController.update);
router.delete('/terminals/:id', roleMiddleware(['admin']), validate({ params: idParam }), terminalController.delete);

// Rutas de Notificaciones
router.get('/notifications/unread', notificationController.getUnread);
router.get('/notifications', notificationController.getAll);
router.put('/notifications/:id/read', validate({ params: idParam }), notificationController.markAsRead);

// Backups (solo admin)
router.post('/backups/run', roleMiddleware(['admin']), backupController.run);

// 404 JSON en API (evita HTML genérico y facilita depuración)
router.use((req, res) => {
    res.status(404).json({ message: 'Ruta API no encontrada', path: req.path, method: req.method });
});

module.exports = router;
