const bcrypt = require("bcryptjs");
const db = require("../DB/mysql");
const Paciente = require("../models/paciente.model");
const Usuario = require("../models/usuario.model");
const { generarToken } = require("../helpers/jwt");

const registrarPaciente = async (req, res) => {
    try {
        const datos = { ...req.body };
        datos.password = await bcrypt.hash(datos.password, 10);
        await Paciente.registrar(datos);
        res.status(201).json({ ok: true, mensaje: `Bienvenid@, ${datos.nombre}` });
    } catch (error) {
        console.error("Error en registro:", error);
        res.status(500).json({ ok: false, mensaje: "Error al registrar" });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await Usuario.buscarPorEmail(email);

        if (!user) {
            return res.status(404).json({
                ok: false,
                mensaje: "Usuario desconocido, por favor regístrese o cree una cuenta"
            });
        }

        if (user.estado === 0) {
            return res.status(403).json({
                ok: false,
                mensaje: "Usuario no activo"
            });
        }

        let passwordValida = await bcrypt.compare(password, user.password);
        
        // Fallback para contraseñas legacy (texto plano)
        if (!passwordValida && user.password === password) {
            passwordValida = true;
            const hashed = await bcrypt.hash(password, 10);
            await db.executeQuery("UPDATE USUARIO SET password = ? WHERE id_usuario = ?", [hashed, user.id_usuario]);
        }

        if (!passwordValida) {
            return res.status(401).json({ ok: false, mensaje: "Credenciales incorrectas" });
        }

        const token = generarToken(user);

        res.status(200).json({
            ok: true,
            token,
            usuario: {
                id: user.id_usuario,
                email: user.email,
                nombre: user.nombre,
                apellido: user.apellido,
                id_rol: user.id_rol
            }
        });
    } catch (error) {
        console.error("Error en login:", error);
        res.status(500).json({ ok: false, mensaje: "Error en login" });
    }
};

module.exports = {
    registrarPaciente,
    login
};