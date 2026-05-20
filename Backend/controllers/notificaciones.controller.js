const db = require("../DB/mysql");

const getNotificaciones = async (req, res) => {
    try {
        const { id_usuario } = req.params;
        const rows = await db.executeQuery(
            "SELECT id_notificacion, mensaje, tipo, leido, id_referencia, fecha_creacion FROM NOTIFICACION WHERE id_usuario = ? ORDER BY fecha_creacion DESC LIMIT 20",
            [id_usuario]
        );
        res.json({ ok: true, data: rows });
    } catch (error) {
        console.error("Error obteniendo notificaciones:", error);
        res.status(500).json({ ok: false, mensaje: "Error al obtener notificaciones" });
    }
};

const marcarLeida = async (req, res) => {
    try {
        const { id_notificacion } = req.params;
        await db.executeQuery(
            "UPDATE NOTIFICACION SET leido = 1 WHERE id_notificacion = ?",
            [id_notificacion]
        );
        res.json({ ok: true });
    } catch (error) {
        console.error("Error marcando notificacion:", error);
        res.status(500).json({ ok: false, mensaje: "Error al marcar notificacion" });
    }
};

const marcarTodasLeidas = async (req, res) => {
    try {
        const { id_usuario } = req.params;
        await db.executeQuery(
            "UPDATE NOTIFICACION SET leido = 1 WHERE id_usuario = ? AND leido = 0",
            [id_usuario]
        );
        res.json({ ok: true });
    } catch (error) {
        console.error("Error marcando notificaciones:", error);
        res.status(500).json({ ok: false, mensaje: "Error al marcar notificaciones" });
    }
};

module.exports = { getNotificaciones, marcarLeida, marcarTodasLeidas };
