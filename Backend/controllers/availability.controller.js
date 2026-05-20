const db = require("../DB/mysql");

const getDuracionConsulta = async (req, res) => {
    try {
        const { id_especialista } = req.params;
        const rows = await db.executeQuery(
            "SELECT duracion_consulta FROM ESPECIALISTA WHERE id_especialista = ?",
            [id_especialista]
        );
        res.json({ ok: true, duracion_minutos: rows[0]?.duracion_consulta || 30 });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error interno" });
    }
};

const actualizarDuracionConsulta = async (req, res) => {
    try {
        const { id_especialista, duracion_minutos } = req.body;
        if (!id_especialista || !duracion_minutos) {
            return res.status(400).json({ ok: false, mensaje: "Faltan datos" });
        }
        await db.executeQuery(
            "UPDATE ESPECIALISTA SET duracion_consulta = ? WHERE id_especialista = ?",
            [duracion_minutos, id_especialista]
        );
        res.json({ ok: true, mensaje: "Duracion actualizada" });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error actualizando duracion" });
    }
};

const getDisponibilidadEspecialista = async (req, res) => {
    try {
        const { id_especialista, mes, anio } = req.params;
        const dias = await db.executeQuery(
            "SELECT fecha, hora_inicio, hora_fin FROM DISPONIBILIDAD WHERE id_especialista = ? AND MONTH(fecha) = ? AND YEAR(fecha) = ?",
            [id_especialista, mes, anio]
        );
        res.json({ ok: true, data: dias });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error obteniendo disponibilidad" });
    }
};

const guardarDisponibilidad = async (req, res) => {
    try {
        const { id_especialista, fecha, hora_inicio, hora_fin } = req.body;

        await db.executeQuery(
            "DELETE FROM DISPONIBILIDAD WHERE id_especialista = ? AND fecha = ?",
            [id_especialista, fecha]
        );

        await db.executeQuery(
            "INSERT INTO DISPONIBILIDAD (id_especialista, fecha, hora_inicio, hora_fin) VALUES (?, ?, ?, ?)",
            [id_especialista, fecha, hora_inicio, hora_fin]
        );

        res.json({ ok: true, mensaje: "Disponibilidad guardada" });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error guardando disponibilidad" });
    }
};

module.exports = {
    getDuracionConsulta,
    actualizarDuracionConsulta,
    getDisponibilidadEspecialista,
    guardarDisponibilidad
};
