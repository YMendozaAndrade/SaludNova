const db = require("../DB/mysql");

const crearOrden = async (req, res) => {
    try {
        const { id_cita } = req.params;
        const { tipo, descripcion } = req.body;

        if (!tipo || !descripcion) {
            return res.status(400).json({ ok: false, mensaje: "tipo y descripcion son requeridos" });
        }
        if (!["examen", "medicamento"].includes(tipo)) {
            return res.status(400).json({ ok: false, mensaje: "tipo debe ser 'examen' o 'medicamento'" });
        }

        const sql = "INSERT INTO ORDEN (id_cita, tipo, descripcion) VALUES (?, ?, ?)";
        const result = await db.executeQuery(sql, [id_cita, tipo, descripcion]);
        res.status(201).json({ ok: true, id_orden: result.insertId });
    } catch (error) {
        console.error("Error creando orden:", error);
        res.status(500).json({ ok: false, mensaje: "Error al crear orden" });
    }
};

const getOrdenesPorCita = async (req, res) => {
    try {
        const { id_cita } = req.params;
        const rows = await db.executeQuery(
            "SELECT id_orden, tipo, descripcion, created_at FROM ORDEN WHERE id_cita = ? ORDER BY created_at ASC",
            [id_cita]
        );
        res.json({ ok: true, data: rows });
    } catch (error) {
        console.error("Error obteniendo ordenes:", error);
        res.status(500).json({ ok: false, mensaje: "Error al obtener ordenes" });
    }
};

const getOrdenesPorPaciente = async (req, res) => {
    try {
        const { id_paciente } = req.params;
        const rows = await db.executeQuery(`
            SELECT O.id_orden, O.tipo, O.descripcion, O.created_at,
                   C.id_cita, C.fecha as cita_fecha,
                   U.nombre as esp_nombre, U.apellido as esp_apellido,
                   ES.nombre as especialidad
            FROM ORDEN O
            INNER JOIN CITA C ON O.id_cita = C.id_cita
            INNER JOIN ESPECIALISTA E ON C.id_especialista = E.id_especialista
            INNER JOIN USUARIO U ON E.id_usuario = U.id_usuario
            INNER JOIN ESPECIALIDAD ES ON E.id_especialidad = ES.id_especialidad
            WHERE C.id_paciente = ?
            ORDER BY O.created_at DESC
        `, [id_paciente]);
        res.json({ ok: true, data: rows });
    } catch (error) {
        console.error("Error obteniendo ordenes del paciente:", error);
        res.status(500).json({ ok: false, mensaje: "Error al obtener ordenes" });
    }
};

const eliminarOrden = async (req, res) => {
    try {
        const { id_orden } = req.params;
        await db.executeQuery("DELETE FROM ORDEN WHERE id_orden = ?", [id_orden]);
        res.json({ ok: true, mensaje: "Orden eliminada" });
    } catch (error) {
        console.error("Error eliminando orden:", error);
        res.status(500).json({ ok: false, mensaje: "Error al eliminar orden" });
    }
};

module.exports = {
    crearOrden,
    getOrdenesPorCita,
    getOrdenesPorPaciente,
    eliminarOrden
};
