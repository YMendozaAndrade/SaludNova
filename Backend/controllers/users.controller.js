const bcrypt = require("bcryptjs");
const db = require("../DB/mysql");

const crearUsuario = async (req, res) => {
    try {
        const { tipo, nombre, apellido, email, password, id_rol, especialidad, registro_medico, departamento, ciudad, fecha_nacimiento, genero, tipo_documento, numero_documento, telefono } = req.body;

        if (!nombre || !apellido || !email || !password) {
            return res.status(400).json({ ok: false, mensaje: "Faltan datos obligatorios" });
        }

        const checkEmail = await db.executeQuery("SELECT id_usuario FROM USUARIO WHERE email = ?", [email]);
        if (checkEmail.length > 0) {
            return res.status(400).json({ ok: false, mensaje: "El correo ya esta registrado" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await db.executeQuery(
            "INSERT INTO USUARIO (tipo_documento, numero_documento, nombre, apellido, email, telefono, password, genero, estado, id_rol, ciudad, fecha_nacimiento) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)",
            [tipo_documento || "CC", numero_documento || "000000", nombre, apellido, email, telefono || "", hashedPassword, genero || "Otro", id_rol || 3, ciudad || "Bogota", fecha_nacimiento || null]
        );

        const userId = result.insertId;

        if (tipo === "especialista") {
            await db.executeQuery(
                "INSERT INTO ESPECIALISTA (id_usuario, id_especialidad, registro_medico, id_departamento) VALUES (?, ?, ?, ?)",
                [userId, especialidad, registro_medico, departamento || null]
            );
        } else if (tipo === "administrativo") {
            await db.executeQuery(
                "INSERT INTO ADMINISTRATIVO (id_usuario, id_departamento, inicio_cargo) VALUES (?, ?, NOW())",
                [userId, departamento || 1]
            );
        } else if (tipo === "secretaria") {
            await db.executeQuery(
                "INSERT INTO SECRETARIA (id_usuario, telefono_interno, id_departamento) VALUES (?, ?, ?)",
                [userId, telefono || 0, departamento || 1]
            );
        } else if (tipo === "paciente") {
            const checkPaciente = await db.executeQuery("SELECT id_paciente FROM PACIENTE WHERE id_usuario = ?", [userId]);
            if (checkPaciente.length === 0) {
                await db.executeQuery(
                    "INSERT INTO PACIENTE (id_usuario, tipo_sangre, eps, id_regimen) VALUES (?, ?, ?, ?)",
                    [userId, "O+", "Sin EPS", 1]
                );
            }
        }

        res.status(201).json({ ok: true, mensaje: "Usuario creado correctamente", email, password });
    } catch (error) {
        console.error("Error creando usuario:", error);
        res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

const cambiarEstadoUsuario = async (req, res) => {
    try {
        const { id_usuario } = req.params;
        const { estado } = req.body;

        if (estado !== 0 && estado !== 1) {
            return res.status(400).json({ ok: false, mensaje: "Estado invalido" });
        }

        await db.executeQuery("UPDATE USUARIO SET estado = ? WHERE id_usuario = ?", [estado, id_usuario]);
        res.json({ ok: true, mensaje: `Usuario ${estado === 1 ? "activado" : "desactivado"}` });
    } catch (error) {
        console.error("Error cambiando estado:", error);
        res.status(500).json({ ok: false, mensaje: "Error interno" });
    }
};

const actualizarUsuario = async (req, res) => {
    try {
        const { id_usuario } = req.params;
        const { nombre, apellido, email, telefono, ciudad, tipo_documento, numero_documento, genero, tipo_sangre, eps, id_regimen } = req.body;

        await db.executeQuery(
            "UPDATE USUARIO SET nombre=?, apellido=?, email=?, telefono=?, ciudad=?, tipo_documento=?, numero_documento=?, genero=? WHERE id_usuario=?",
            [nombre, apellido, email, telefono, ciudad, tipo_documento, numero_documento, genero, id_usuario]
        );

        const paciente = await db.executeQuery("SELECT id_paciente FROM PACIENTE WHERE id_usuario=?", [id_usuario]);
        if (paciente.length > 0) {
            await db.executeQuery(
                "UPDATE PACIENTE SET tipo_sangre=?, eps=?, id_regimen=? WHERE id_usuario=?",
                [tipo_sangre || "O+", eps || "Sin EPS", id_regimen || 1, id_usuario]
            );
        }

        res.json({ ok: true, mensaje: "Usuario actualizado correctamente" });
    } catch (error) {
        console.error("Error actualizando usuario:", error);
        res.status(500).json({ ok: false, mensaje: "Error interno" });
    }
};

const buscarPaciente = async (req, res) => {
    try {
        const { q } = req.query;
        if (!q) return res.status(400).json({ ok: false, mensaje: "Parametro de busqueda requerido" });

        const usuarios = await db.executeQuery(
            `SELECT u.*, p.tipo_sangre, p.eps, p.id_regimen
             FROM USUARIO u
             LEFT JOIN PACIENTE p ON u.id_usuario = p.id_usuario
             WHERE u.id_rol=1 AND (u.email LIKE ? OR u.numero_documento LIKE ?)
             LIMIT 20`,
            [`%${q}%`, `%${q}%`]
        );

        if (usuarios.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Paciente no encontrado" });
        }

        res.json({ ok: true, data: usuarios });
    } catch (error) {
        console.error("Error buscando paciente:", error);
        res.status(500).json({ ok: false, mensaje: "Error interno" });
    }
};

const getUsuarios = async (req, res) => {
    try {
        const usuarios = await db.executeQuery(
            "SELECT u.id_usuario, u.nombre, u.apellido, u.email, u.estado, u.id_rol, u.tipo_documento, u.numero_documento, u.telefono, u.ciudad, " +
            "CASE u.id_rol WHEN 1 THEN 'Paciente' WHEN 2 THEN 'Admin' WHEN 3 THEN 'Especialista' WHEN 4 THEN 'Secretaria' END as rol " +
            "FROM USUARIO u ORDER BY u.id_usuario DESC"
        );
        res.json({ ok: true, data: usuarios });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error obteniendo usuarios" });
    }
};

const getDepartamentos = async (req, res) => {
    try {
        const deptos = await db.executeQuery("SELECT id_departamento as id, nombre_departamento as nombre FROM DEPARTAMENTO");
        res.json({ ok: true, data: deptos });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error obteniendo departamentos" });
    }
};

const getEspecialidades = async (req, res) => {
    try {
        const esp = await db.executeQuery("SELECT id_especialidad as id, nombre FROM ESPECIALIDAD");
        res.json({ ok: true, data: esp });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error obteniendo especialidades" });
    }
};

module.exports = {
    crearUsuario,
    cambiarEstadoUsuario,
    actualizarUsuario,
    buscarPaciente,
    getUsuarios,
    getDepartamentos,
    getEspecialidades
};
