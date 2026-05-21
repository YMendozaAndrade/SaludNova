const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5033',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

const usuarioRoutes = require('./Routes/usuarios.routes');
const citasRoutes = require('./Routes/citas.routes');
const pagosRoutes = require('./Routes/pagos.routes');
const adminRoutes = require('./Routes/admin.routes');
const authRoutes = require('./Routes/auth.routes');
const notificacionesRoutes = require('./Routes/notificaciones.routes');

app.use('/api/usuarios', usuarioRoutes);
app.use('/api/citas', citasRoutes);
app.use('/api/pagos', pagosRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/notificaciones', notificacionesRoutes);

const PORT = process.env.PORT || 28421;
app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
});