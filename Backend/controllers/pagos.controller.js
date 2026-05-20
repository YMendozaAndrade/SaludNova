const db = require("../DB/mysql");
const crypto = require("crypto");
const axios = require("axios");

require("dotenv").config();

const WOMPI_BASE_URL = process.env.WOMPI_BASE_URL || "https://production.wompi.co";
const WOMPI_PRIVATE_KEY = process.env.WOMPI_PRIVATE_KEY;
const WOMPI_PUBLIC_KEY = process.env.WOMPI_PUBLIC_KEY;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5000";

const isSimulation = !WOMPI_PRIVATE_KEY || WOMPI_PRIVATE_KEY.includes("YOUR_PRIVATE_KEY");

const PRECIO_DEFAULT = 150000;

const obtenerPrecioEspecialidad = async (id_especialidad) => {
    if (!id_especialidad) return PRECIO_DEFAULT;
    try {
        const rows = await db.executeQuery(
            "SELECT precio FROM ESPECIALIDAD WHERE id_especialidad = ?",
            [id_especialidad]
        );
        return rows[0]?.precio || PRECIO_DEFAULT;
    } catch {
        return PRECIO_DEFAULT;
    }
};

const crearPago = async (req, res) => {
    try {
        const { id_paciente, concepto, customer_email, id_especialidad, id_cita } = req.body;

        if (!id_paciente || !concepto) {
            return res.status(400).json({ ok: false, mensaje: "id_paciente y concepto son requeridos" });
        }

        const monto = await obtenerPrecioEspecialidad(id_especialidad);
        const monto_cents = monto * 100;

        const reference = `SN-${id_paciente}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        const sql = `INSERT INTO PAGO (id_paciente, monto_cents, moneda, concepto, wompi_reference, estado, id_cita)
                     VALUES (?, ?, 'COP', ?, ?, 'pendiente', ?)`;
        const result = await db.executeQuery(sql, [id_paciente, monto_cents, concepto, reference, id_cita || null]);
        const id_pago = result.insertId;

        let wompiUrl;
        let transactionId;

        if (isSimulation) {
            await new Promise(r => setTimeout(r, 1000));
            transactionId = `SIM-${id_pago}-${Date.now()}`;
            wompiUrl = `${FRONTEND_URL}/pago-simulado/${id_pago}`;
        } else {
            const redirect_url = `${FRONTEND_URL}/pagos/estado/${id_pago}`;
            try {
                const wompiResponse = await axios.post(`${WOMPI_BASE_URL}/v1/transactions`, {
                    acceptance_token: "token_de_aceptacion_placeholder",
                    amount_in_cents: monto_cents,
                    currency: "COP",
                    customer_email: customer_email || "paciente@saludnova.com",
                    payment_method: { type: "REDIRECT_SAFE", installments: 1 },
                    reference: reference,
                    redirect_url: redirect_url
                }, {
                    headers: { Authorization: `Bearer ${WOMPI_PRIVATE_KEY}` }
                });
                transactionId = wompiResponse.data.data?.id;
                wompiUrl = wompiResponse.data.data?.redirect_url;
            } catch (wompiError) {
                console.error("Error Wompi:", wompiError.response?.data || wompiError.message);
                return res.status(500).json({ ok: false, mensaje: "Error con Wompi" });
            }
        }

        if (transactionId) {
            await db.executeQuery(
                "UPDATE PAGO SET wompi_transaction_id = ?, wompi_url = ? WHERE id_pago = ?",
                [transactionId, wompiUrl, id_pago]
            );
        }

        res.status(201).json({
            ok: true,
            data: {
                id_pago,
                wompi_url: wompiUrl,
                reference,
                monto_cents
            }
        });
    } catch (error) {
        console.error("Error creando pago:", error);
        res.status(500).json({ ok: false, mensaje: "Error al crear el pago" });
    }
};

const getPagosPaciente = async (req, res) => {
    try {
        const { id_paciente } = req.params;
        const sql = `
            SELECT p.id_pago, p.id_paciente, p.monto_cents, p.moneda, p.concepto, p.estado,
                   p.wompi_reference, p.wompi_transaction_id, p.wompi_url,
                   p.id_cita,
                   p.fecha_creacion, p.fecha_actualizacion
            FROM PAGO p
            WHERE p.id_paciente = ?
            ORDER BY p.fecha_creacion DESC`;
        const rows = await db.executeQuery(sql, [id_paciente]);
        res.status(200).json({ ok: true, data: rows });
    } catch (error) {
        console.error("Error obteniendo pagos:", error);
        res.status(500).json({ ok: false, mensaje: "Error al obtener pagos" });
    }
};

const getPagoPorId = async (req, res) => {
    try {
        const { id_pago } = req.params;
        const sql = `
            SELECT p.id_pago, p.id_paciente, p.monto_cents, p.moneda, p.concepto, p.estado,
                   p.wompi_reference, p.wompi_transaction_id, p.wompi_url,
                   p.id_cita,
                   p.fecha_creacion, p.fecha_actualizacion
            FROM PAGO p
            WHERE p.id_pago = ?`;
        const rows = await db.executeQuery(sql, [id_pago]);

        if (rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Pago no encontrado" });
        }

        res.status(200).json({ ok: true, data: rows[0] });
    } catch (error) {
        console.error("Error obteniendo pago:", error);
        res.status(500).json({ ok: false, mensaje: "Error al obtener el pago" });
    }
};

const getEstadoWompi = async (req, res) => {
    try {
        const { wompi_transaction_id } = req.params;

        const response = await axios.get(
            `${WOMPI_BASE_URL}/v1/transactions/${wompi_transaction_id}`,
            {
                headers: {
                    Authorization: `Bearer ${WOMPI_PUBLIC_KEY}`
                }
            }
        );

        const wompiStatus = response.data.data?.status;

        if (wompiStatus) {
            const estadoMap = {
                "APPROVED": "aprobada",
                "DECLINED": "rechazada",
                "VOIDED": "anulada",
                "PENDING": "pendiente"
            };
            const estadoLocal = estadoMap[wompiStatus] || wompiStatus.toLowerCase();

            await db.executeQuery(
                "UPDATE PAGO SET estado = ? WHERE wompi_transaction_id = ?",
                [estadoLocal, wompi_transaction_id]
            );
        }

        res.status(200).json({
            ok: true,
            wompi_status: wompiStatus,
            data: response.data.data
        });
    } catch (error) {
        console.error("Error consultando Wompi:", error.response?.data || error.message);
        res.status(500).json({ ok: false, mensaje: "Error al consultar estado en Wompi" });
    }
};

const webhookWompi = async (req, res) => {
    try {
        const { id, status } = req.body;

        if (!id || !status) {
            return res.status(400).json({ ok: false, mensaje: "Datos incompletos del webhook" });
        }

        const estadoMap = {
            "APPROVED": "aprobada",
            "DECLINED": "rechazada",
            "VOIDED": "anulada",
            "PENDING": "pendiente"
        };
        const estadoLocal = estadoMap[status] || status.toLowerCase();

        await db.executeQuery(
            "UPDATE PAGO SET estado = ? WHERE wompi_transaction_id = ?",
            [estadoLocal, id]
        );

        // Si el pago fue aprobado, actualizar la cita vinculada
        if (estadoLocal === "aprobada") {
            const pago = await db.executeQuery(
                "SELECT id_cita FROM PAGO WHERE wompi_transaction_id = ?",
                [id]
            );
            if (pago[0]?.id_cita) {
                await db.executeQuery(
                    "UPDATE CITA SET estado = 'agendada' WHERE id_cita = ?",
                    [pago[0].id_cita]
                );
            }
        }

        res.status(200).json({ ok: true });
    } catch (error) {
        console.error("Error procesando webhook:", error);
        res.status(500).json({ ok: false, mensaje: "Error procesando webhook" });
    }
};

const actualizarEstado = async (req, res) => {
    try {
        const { id_pago } = req.params;
        const { estado } = req.body;

        if (!estado) {
            return res.status(400).json({ ok: false, mensaje: "Estado es requerido" });
        }

        await db.executeQuery(
            "UPDATE PAGO SET estado = ? WHERE id_pago = ?",
            [estado, id_pago]
        );

        res.status(200).json({ ok: true });
    } catch (error) {
        console.error("Error actualizando estado:", error);
        res.status(500).json({ ok: false, mensaje: "Error al actualizar estado" });
    }
};

const simularAprobacion = async (req, res) => {
    try {
        const { id_pago } = req.params;
        // Obtener el pago para saber si tiene id_cita vinculado
        const pago = await db.executeQuery(
            "SELECT id_cita FROM PAGO WHERE id_pago = ?",
            [id_pago]
        );

        await db.executeQuery("UPDATE PAGO SET estado = 'aprobada' WHERE id_pago = ?", [id_pago]);

        // Si el pago tiene una cita vinculada, actualizarla a agendada
        if (pago[0]?.id_cita) {
            await db.executeQuery(
                "UPDATE CITA SET estado = 'agendada' WHERE id_cita = ?",
                [pago[0].id_cita]
            );
        }

        res.json({ ok: true, mensaje: "Pago aprobado en simulación" });
    } catch (error) {
        console.error("Error simulando pago:", error);
        res.status(500).json({ ok: false, mensaje: "Error simulando" });
    }
};

const calcularHorarioExtra = async (req, res) => {
    try {
        const { id_especialista, fecha } = req.params;
        const [y, M, d] = fecha.split("-").map(Number);

        const espResult = await db.executeQuery(
            "SELECT duracion_consulta FROM ESPECIALISTA WHERE id_especialista = ?",
            [id_especialista]
        );
        const duracion = espResult[0]?.duracion_consulta || 30;

        const ultimaCita = await db.executeQuery(
            "SELECT fecha FROM CITA WHERE id_especialista = ? AND DATE(fecha) = ? AND estado NOT IN ('cancelada', 'pendiente_pago') ORDER BY fecha DESC LIMIT 1",
            [id_especialista, fecha]
        );

        let horaInicio;
        if (ultimaCita.length > 0) {
            const [uy, uM, ud, uh, um, us] = String(ultimaCita[0].fecha).split(/[- :]/).map(Number);
            const ultimaFecha = new Date(uy, uM - 1, ud, uh, um, us);
            horaInicio = new Date(ultimaFecha.getTime() + duracion * 60000);
        } else {
            const dispResult = await db.executeQuery(
                "SELECT hora_inicio FROM DISPONIBILIDAD WHERE id_especialista = ? AND fecha = ?",
                [id_especialista, fecha]
            );
            if (dispResult.length > 0) {
                const [h, m] = dispResult[0].hora_inicio.split(":").map(Number);
                horaInicio = new Date(y, M - 1, d, h, m, 0);
            } else {
                horaInicio = new Date(y, M - 1, d, 8, 0, 0);
            }
        }

        const hh = String(horaInicio.getHours()).padStart(2, "0");
        const mm = String(horaInicio.getMinutes()).padStart(2, "0");
        const horaStr = `${hh}:${mm}`;
        const fechaCompleta = `${fecha} ${horaStr}:00`;

        let despuesDe = "";
        if (ultimaCita.length > 0) {
            const pacResult = await db.executeQuery(
                "SELECT U.nombre, U.apellido FROM CITA C INNER JOIN PACIENTE P ON C.id_paciente = P.id_paciente INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario WHERE C.fecha = ?",
                [ultimaCita[0].fecha]
            );
            if (pacResult.length > 0) {
                despuesDe = `${pacResult[0].nombre} ${pacResult[0].apellido}`;
            }
        }

        res.json({
            ok: true,
            data: {
                hora: horaStr,
                fecha_completa: fechaCompleta,
                despues_de: despuesDe,
                es_extra: ultimaCita.length > 0
            }
        });
    } catch (error) {
        console.error("Error calculando horario:", error);
        res.status(500).json({ ok: false, mensaje: "Error al calcular horario" });
    }
};

const agendarCitaPostPago = async (req, res) => {
    try {
        const { id_pago, id_especialista, fecha } = req.body;

        if (!id_pago || !id_especialista || !fecha) {
            return res.status(400).json({ ok: false, mensaje: "id_pago, id_especialista y fecha son requeridos" });
        }

        const pago = await db.executeQuery(
            "SELECT id_paciente, estado FROM PAGO WHERE id_pago = ?",
            [id_pago]
        );

        if (pago.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Pago no encontrado" });
        }

        if (pago[0].estado !== "aprobada") {
            return res.status(400).json({ ok: false, mensaje: "El pago no ha sido aprobado" });
        }

        const ocupadas = await db.executeQuery(
            "SELECT COUNT(*) as count FROM CITA WHERE id_especialista = ? AND fecha = ? AND estado NOT IN ('cancelada', 'pendiente_pago')",
            [id_especialista, fecha]
        );

        if (ocupadas[0].count > 0) {
            return res.status(409).json({ ok: false, mensaje: "El horario seleccionado ya está ocupado" });
        }

        const citaResult = await db.executeQuery(
            "INSERT INTO CITA (fecha, id_paciente, id_especialista, estado) VALUES (?, ?, ?, 'agendada')",
            [fecha, pago[0].id_paciente, id_especialista]
        );

        const id_cita = citaResult.insertId;

        await db.executeQuery(
            "UPDATE PAGO SET id_cita = ? WHERE id_pago = ?",
            [id_cita, id_pago]
        );

        const esp = await db.executeQuery(
            "SELECT id_usuario FROM ESPECIALISTA WHERE id_especialista = ?",
            [id_especialista]
        );

        const id_usuario_especialista = esp[0]?.id_usuario;

        const paciente = await db.executeQuery(
            "SELECT U.nombre, U.apellido FROM PACIENTE P INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario WHERE P.id_paciente = ?",
            [pago[0].id_paciente]
        );

        const nombrePaciente = paciente[0] ? `${paciente[0].nombre} ${paciente[0].apellido}` : "Paciente";

        const especialistaInfo = await db.executeQuery(
            "SELECT ES.nombre as especialidad FROM ESPECIALISTA E INNER JOIN ESPECIALIDAD ES ON E.id_especialidad = ES.id_especialidad WHERE E.id_especialista = ?",
            [id_especialista]
        );

        const nombreEspecialidad = especialistaInfo[0]?.especialidad || "Consulta";

        const fechaCita = new Date(fecha);
        const fechaFormateada = fechaCita.toLocaleDateString("es-CO", {
            weekday: "long", year: "numeric", month: "long", day: "numeric",
            hour: "2-digit", minute: "2-digit"
        });

        const mensaje = `Nuevo paciente: ${nombrePaciente} - ${nombreEspecialidad} el ${fechaFormateada}`;
        await db.executeQuery(
            "INSERT INTO NOTIFICACION (id_usuario, mensaje, tipo, id_referencia) VALUES (?, ?, 'nueva_cita', ?)",
            [id_usuario_especialista, mensaje, id_cita]
        );

        res.status(201).json({
            ok: true,
            mensaje: "Cita agendada exitosamente",
            data: { id_cita, fecha }
        });
    } catch (error) {
        console.error("Error agendando cita post-pago:", error);
        res.status(500).json({ ok: false, mensaje: "Error al agendar cita" });
    }
};

module.exports = {
    crearPago,
    getPagosPaciente,
    getPagoPorId,
    getEstadoWompi,
    webhookWompi,
    actualizarEstado,
    simularAprobacion,
    calcularHorarioExtra,
    agendarCitaPostPago
};
