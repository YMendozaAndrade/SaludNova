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

const usuarioRoutes = require('./routes/usuarios.routes');
const citasRoutes = require('./routes/citas.routes');
const pagosRoutes = require('./routes/pagos.routes');
const adminRoutes = require('./routes/admin.routes');
const authRoutes = require('./routes/auth.routes');
const notificacionesRoutes = require('./routes/notificaciones.routes');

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