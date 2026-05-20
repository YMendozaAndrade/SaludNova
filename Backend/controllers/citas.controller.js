const db = require("../DB/mysql");
const PDFDocument = require("pdfkit");
const { calcularEdad } = require("../helpers/utils");

// Obtener todas las especialidades
const getEspecialidades = async (req, res) => {
    try {
        const sql = "SELECT id_especialidad, nombre, precio FROM ESPECIALIDAD";
        const rows = await db.executeQuery(sql, []);
        res.status(200).json({ ok: true, data: rows });
    } catch (error) {
        console.error("Error obteniendo especialidades:", error);
        res
            .status(500)
            .json({ ok: false, mensaje: "Error al obtener especialidades" });
    }
};

// Obtener especialistas por especialidad
const getEspecialistasPorEspecialidad = async (req, res) => {
    try {
        const { id_especialidad } = req.params;
        const sql = `
            SELECT E.id_especialista, E.registro_medico, 
                   U.nombre, U.apellido
            FROM ESPECIALISTA E
            INNER JOIN USUARIO U ON E.id_usuario = U.id_usuario
            WHERE E.id_especialidad = ?`;
        const rows = await db.executeQuery(sql, [id_especialidad]);
        res.status(200).json({ ok: true, data: rows });
    } catch (error) {
        console.error("Error obteniendo especialistas:", error);
        res
            .status(500)
            .json({ ok: false, mensaje: "Error al obtener especialistas" });
    }
};

// Agendar cita
const agendarCita = async (req, res) => {
    try {
        const { id_paciente, id_especialista, fecha } = req.body;
        const sql = `INSERT INTO CITA (fecha, id_paciente, id_especialista, estado) 
                     VALUES (?, ?, ?, 'agendada')`;
        await db.executeQuery(sql, [fecha, id_paciente, id_especialista]);
        res.status(201).json({ ok: true, mensaje: "Cita agendada exitosamente" });
    } catch (error) {
        console.error("Error agendando cita:", error);
        res.status(500).json({ ok: false, mensaje: "Error al agendar cita" });
    }
};

// Obtener citas del especialista

//Obtener paciente por usuario
const getPacientePorUsuario = async (req, res) => {
    try {
        const { id_usuario } = req.params;
        const sql = "SELECT id_paciente FROM PACIENTE WHERE id_usuario = ?";
        const rows = await db.executeQuery(sql, [id_usuario]);
        if (rows.length > 0) {
            res.status(200).json({ ok: true, id_paciente: rows[0].id_paciente });
        } else {
            res.status(404).json({ ok: false, mensaje: "Paciente no encontrado" });
        }
    } catch (error) {
        console.error("Error obteniendo paciente:", error);
        res.status(500).json({ ok: false, mensaje: "Error al obtener paciente" });
    }
};

// Obtener citas del paciente
const getCitasPaciente = async (req, res) => {
    try {
        const { id_paciente } = req.params;
        const sql = `
            SELECT C.id_cita, C.fecha, C.estado,
                   U.nombre, U.apellido,
                   ES.nombre as especialidad
            FROM CITA C
            INNER JOIN ESPECIALISTA E ON C.id_especialista = E.id_especialista
            INNER JOIN USUARIO U ON E.id_usuario = U.id_usuario
            INNER JOIN ESPECIALIDAD ES ON E.id_especialidad = ES.id_especialidad
            WHERE C.id_paciente = ?
            ORDER BY
              CASE WHEN C.estado = 'agendada' THEN 0 ELSE 1 END,
              C.fecha DESC`;
        const rows = await db.executeQuery(sql, [id_paciente]);
        res.status(200).json({ ok: true, data: rows });
    } catch (error) {
        console.error("Error obteniendo citas:", error);
        res.status(500).json({ ok: false, mensaje: "Error al obtener citas" });
    }
};

// Cancelar cita
const cancelarCita = async (req, res) => {
    try {
        const { id_cita } = req.params;
        const sql = `UPDATE CITA SET estado = 'cancelada' WHERE id_cita = ?`;
        await db.executeQuery(sql, [id_cita]);
        res.status(200).json({ ok: true, mensaje: "Cita cancelada" });
    } catch (error) {
        console.error("Error cancelando cita:", error);
        res.status(500).json({ ok: false, mensaje: "Error al cancelar cita" });
    }
};

// Reprogramar cita
const reprogramarCita = async (req, res) => {
    try {
        const { id_cita } = req.params;
        const { fecha } = req.body;
        const sql = `UPDATE CITA SET fecha = ?, estado = 'reprogramada' WHERE id_cita = ?`;
        await db.executeQuery(sql, [fecha, id_cita]);
        res.status(200).json({ ok: true, mensaje: "Cita reprogramada" });
    } catch (error) {
        console.error("Error reprogramando cita:", error);
        res.status(500).json({ ok: false, mensaje: "Error al reprogramar cita" });
    }
};

const getEspecialistaPorUsuario = async (req, res) => {
    try {
        const { id_usuario } = req.params;

        const sql = "SELECT id_especialista FROM ESPECIALISTA WHERE id_usuario = ?";
        const rows = await db.executeQuery(sql, [id_usuario]);

        if (rows.length > 0) {
            res
                .status(200)
                .json({ ok: true, id_especialista: rows[0].id_especialista });
        } else {
            res
                .status(404)
                .json({ ok: false, mensaje: "Especialista no encontrado" });
        }
    } catch (error) {
        console.error("Error obteniendo especialista:", error);
        res
            .status(500)
            .json({ ok: false, mensaje: "Error al obtener especialista" });
    }
};

const getCitasEspecialista = async (req, res) => {
    try {
        const { id_especialista } = req.params;

        const sql = `
            SELECT C.id_cita, C.fecha, C.estado,
                   U.nombre, U.apellido
            FROM CITA C
            INNER JOIN PACIENTE P ON C.id_paciente = P.id_paciente
            INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario
            WHERE C.id_especialista = ?
              AND C.estado != 'pendiente_pago'
            ORDER BY C.fecha ASC`;

        const rows = await db.executeQuery(sql, [id_especialista]);

        res.status(200).json({ ok: true, data: rows });
    } catch (error) {
        console.error("Error obteniendo citas del especialista:", error);
        res.status(500).json({ ok: false, mensaje: "Error al obtener citas" });
    }
};

const getConsultaPorCita = async (req, res) => {
    try {
        const { id_cita } = req.params;

        const sql = `
            SELECT 
                C.id_cita,
                C.fecha,
                U.nombre,
                U.apellido,
                U.tipo_documento,
                U.numero_documento,
                U.genero,
                U.email,
                U.telefono,
                U.ciudad,
                U.fecha_nacimiento,

                P.tipo_sangre,
                P.eps,

                R.regimen,

                H.motivo_consulta,
                H.enfermedad_actual,
                H.presion_arterial,
                H.frecuencia_cardiaca,
                H.frecuencia_respiratoria,
                H.temperatura,
                H.codigo_cie10,
                H.diagnostico,
                H.tratamiento
            FROM CITA C
            INNER JOIN PACIENTE P ON C.id_paciente = P.id_paciente
            INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario
            LEFT JOIN REGIMEN R ON P.id_regimen = R.id_regimen
            LEFT JOIN HISTORIA_CLINICA H ON H.id_cita = C.id_cita
            WHERE C.id_cita = ?
        `;

        const rows = await db.executeQuery(sql, [id_cita]);

        if (rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Cita no encontrada" });
        }

        const row = rows[0];
        const edadCalculada = calcularEdad(row.fecha_nacimiento);

        res.json({
            ok: true,
            paciente: {
                nombreCompleto: `${row.nombre} ${row.apellido}`,
                documento: `${row.tipo_documento}: ${row.numero_documento}`,
                genero: row.genero,
                edad: edadCalculada,
                tipoSangre: row.tipo_sangre,
                eps: row.eps,
                regimen: row.regimen,
                telefono: row.telefono,
                email: row.email,
                ciudad: row.ciudad,
                fechaNacimiento: row.fecha_nacimiento
                    ? new Date(row.fecha_nacimiento).toISOString().split("T")[0]
                    : "",
            },
            cita: {
                id: row.id_cita,
                fecha: row.fecha,
            },
            historia: row.motivo_consulta
                ? {
                    motivoConsulta: row.motivo_consulta,
                    enfermedadActual: row.enfermedad_actual,
                    presionArterial: row.presion_arterial,
                    frecuenciaCardiaca: row.frecuencia_cardiaca,
                    frecuenciaRespiratoria: row.frecuencia_respiratoria,
                    temperatura: row.temperatura,
                    codigoCie10: row.codigo_cie10,
                    diagnostico: row.diagnostico,
                    tratamiento: row.tratamiento,
                }
                : null,
        });
    } catch (error) {
        console.error("ERROR:", error);
        res.status(500).json({ ok: false, mensaje: error.message });
    }
};

const guardarHistoria = async (req, res) => {
    try {

        const { id_cita } = req.params;
        const data = req.body;

        // ─────────────────────────────
        // VALIDAR ID DEL ESPECIALISTA
        // ─────────────────────────────

        if (!data.idEspecialista) {
            return res.status(400).json({
                ok: false,
                mensaje: "El id del especialista es requerido"
            });
        }

        // Verificar que el especialista exista
        const especialistaExiste = await db.executeQuery(
            "SELECT id_especialista FROM ESPECIALISTA WHERE id_especialista = ?",
            [data.idEspecialista]
        );

        if (especialistaExiste.length === 0) {
            return res.status(400).json({
                ok: false,
                mensaje: `El especialista ${data.idEspecialista} no existe`
            });
        }

        // ─────────────────────────────
        // VERIFICAR SI YA EXISTE
        // ─────────────────────────────

        const existe = await db.executeQuery(
            "SELECT id_historia FROM HISTORIA_CLINICA WHERE id_cita = ?",
            [id_cita]
        );

        // ─────────────────────────────
        // UPDATE
        // ─────────────────────────────

        if (existe.length > 0) {

            await db.executeQuery(
                `
                UPDATE HISTORIA_CLINICA SET
                    motivo_consulta = ?,
                    enfermedad_actual = ?,
                    presion_arterial = ?,
                    frecuencia_cardiaca = ?,
                    frecuencia_respiratoria = ?,
                    temperatura = ?,
                    codigo_cie10 = ?,
                    diagnostico = ?,
                    tratamiento = ?,
                    id_especialista = ?
                WHERE id_cita = ?
                `,
                [
                    data.motivoConsulta ?? null,
                    data.enfermedadActual ?? null,
                    data.presionArterial ?? null,
                    data.frecuenciaCardiaca ?? null,
                    data.frecuenciaRespiratoria ?? null,
                    data.temperatura ?? null,
                    data.codigoCie10 ?? null,
                    data.diagnostico ?? null,
                    data.tratamiento ?? null,
                    data.idEspecialista,
                    id_cita
                ]
            );

        }

        // ─────────────────────────────
        // INSERT
        // ─────────────────────────────

        else {

            await db.executeQuery(
                `
                INSERT INTO HISTORIA_CLINICA (
                    id_cita,
                    id_especialista,
                    motivo_consulta,
                    enfermedad_actual,
                    presion_arterial,
                    frecuencia_cardiaca,
                    frecuencia_respiratoria,
                    temperatura,
                    codigo_cie10,
                    diagnostico,
                    tratamiento
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `,
                [
                    id_cita,
                    data.idEspecialista,
                    data.motivoConsulta ?? null,
                    data.enfermedadActual ?? null,
                    data.presionArterial ?? null,
                    data.frecuenciaCardiaca ?? null,
                    data.frecuenciaRespiratoria ?? null,
                    data.temperatura ?? null,
                    data.codigoCie10 ?? null,
                    data.diagnostico ?? null,
                    data.tratamiento ?? null
                ]
            );

        }

        // ─────────────────────────────
        // ACTUALIZAR ESTADO CITA
        // ─────────────────────────────

        const ahora = new Date();

        const horaActual =
            `${String(ahora.getHours()).padStart(2, "0")}:` +
            `${String(ahora.getMinutes()).padStart(2, "0")}:` +
            `${String(ahora.getSeconds()).padStart(2, "0")}`;

        try {

            await db.executeQuery(
                "UPDATE CITA SET estado = 'atendida', hora_fin = ? WHERE id_cita = ?",
                [horaActual, id_cita]
            );

        } catch {

            await db.executeQuery(
                "UPDATE CITA SET estado = 'atendida' WHERE id_cita = ?",
                [id_cita]
            );

        }

        res.json({
            ok: true,
            mensaje: "Historia clínica guardada correctamente"
        });

    } catch (error) {

        console.error("ERROR GUARDANDO HISTORIA:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error guardando historia clínica"
        });

    }
};

const getDiasDisponiblesMes = async (req, res) => {
    try {
        const { id_especialista, mes, anio } = req.params;
        const dias = await db.executeQuery(
            "SELECT DATE_FORMAT(fecha, '%Y-%m-%d') as fecha FROM DISPONIBILIDAD WHERE id_especialista = ? AND MONTH(fecha) = ? AND YEAR(fecha) = ?",
            [id_especialista, mes, anio]
        );
        res.json({ ok: true, data: dias.map(d => d.fecha) });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error obteniendo dias" });
    }
};

const getHorariosDisponibles = async (req, res) => {
    try {
        const { id_especialista, fecha } = req.params;

        const duracionResult = await db.executeQuery(
            "SELECT duracion_consulta FROM ESPECIALISTA WHERE id_especialista = ?",
            [id_especialista]
        );
        const duracion = duracionResult[0]?.duracion_consulta || 30;

        const dispResult = await db.executeQuery(
            "SELECT hora_inicio, hora_fin FROM DISPONIBILIDAD WHERE id_especialista = ? AND fecha = ?",
            [id_especialista, fecha]
        );

        if (dispResult.length === 0) {
            return res.json({ ok: true, data: [] });
        }

        const citasOcupadas = await db.executeQuery(
            "SELECT DATE_FORMAT(fecha, '%H:%i') as hora FROM CITA WHERE id_especialista = ? AND DATE(fecha) = ? AND estado NOT IN ('cancelada', 'pendiente_pago')",
            [id_especialista, fecha]
        );
        const ocupados = new Set(citasOcupadas.map(c => c.hora.substring(0, 5)));

        const [inicioH, inicioM] = dispResult[0].hora_inicio.split(":").map(Number);
        const [finH, finM] = dispResult[0].hora_fin.split(":").map(Number);
        const horaInicio = new Date(2000, 0, 1, inicioH, inicioM);
        const horaFin = new Date(2000, 0, 1, finH, finM);

        const horarios = [];
        const actual = new Date(horaInicio);
        while (actual < horaFin) {
            const hh = String(actual.getHours()).padStart(2, "0");
            const mm = String(actual.getMinutes()).padStart(2, "0");
            const etiqueta = `${hh}:${mm}`;
            if (!ocupados.has(etiqueta)) {
                horarios.push(etiqueta);
            }
            actual.setMinutes(actual.getMinutes() + duracion);
        }

        res.json({ ok: true, data: horarios });
    } catch (error) {
        res.status(500).json({ ok: false, mensaje: "Error obteniendo horarios" });
    }
};

const generarPDFHistoria = async (req, res) => {
    try {

        const { id_cita } = req.params;

        const sql = `
            SELECT
                C.id_cita,
                C.fecha,
                C.estado,

                U.nombre,
                U.apellido,
                U.tipo_documento,
                U.numero_documento,
                U.genero,
                U.fecha_nacimiento,
                U.telefono,
                U.email,
                U.ciudad,

                P.tipo_sangre,
                P.eps,

                R.regimen,

                H.motivo_consulta,
                H.enfermedad_actual,
                H.presion_arterial,
                H.frecuencia_cardiaca,
                H.frecuencia_respiratoria,
                H.temperatura,
                H.codigo_cie10,
                H.diagnostico,
                H.tratamiento,

                EU.nombre AS esp_nombre,
                EU.apellido AS esp_apellido

            FROM CITA C

            INNER JOIN PACIENTE P
                ON C.id_paciente = P.id_paciente

            INNER JOIN USUARIO U
                ON P.id_usuario = U.id_usuario

            LEFT JOIN REGIMEN R
                ON P.id_regimen = R.id_regimen

            LEFT JOIN HISTORIA_CLINICA H
                ON H.id_cita = C.id_cita

            LEFT JOIN ESPECIALISTA E
                ON H.id_especialista = E.id_especialista

            LEFT JOIN USUARIO EU
                ON E.id_usuario = EU.id_usuario

            WHERE C.id_cita = ?
        `;

        const rows = await db.executeQuery(sql, [id_cita]);

        if (rows.length === 0) {
            return res.status(404).json({
                ok: false,
                mensaje: "Historia clínica no encontrada"
            });
        }

        const row = rows[0];

        const edad = calcularEdad(row.fecha_nacimiento);

        const fechaConsulta = new Date(row.fecha).toLocaleDateString(
            "es-CO",
            {
                year: "numeric",
                month: "long",
                day: "numeric"
            }
        );

        const PDFDocument = require("pdfkit");

        const doc = new PDFDocument({
            margin: 50,
            size: "A4"
        });

        res.setHeader("Content-Type", "application/pdf");

        res.setHeader(
            "Content-Disposition",
            `inline; filename=historia_clinica_${id_cita}.pdf`
        );

        doc.pipe(res);

        // ─────────────────────────────
        // HEADER
        // ─────────────────────────────

        doc
            .rect(0, 0, 612, 90)
            .fill("#0f172a");

        doc
            .fillColor("#ffffff")
            .fontSize(26)
            .font("Helvetica-Bold")
            .text("SALUDNOVA", 50, 30);

        doc
            .fontSize(12)
            .font("Helvetica")
            .fillColor("#cbd5e1")
            .text("Historia Clínica Digital", 50, 60);

        doc.fillColor("#111827");

        doc.moveDown(4);

        doc
            .roundedRect(50, doc.y, 512, 35, 8)
            .fill("#eff6ff");

        doc
            .fillColor("#1e3a8a")
            .fontSize(11)
            .font("Helvetica-Bold")
            .text(
                `Fecha de consulta: ${fechaConsulta}`,
                65,
                doc.y - 25
            );

        doc.moveDown(2);

        // ─────────────────────────────
        // HELPERS
        // ─────────────────────────────

        const section = (title) => {

            doc.moveDown(1);

            const y = doc.y;

            doc
                .roundedRect(50, y, 512, 28, 6)
                .fill("#1e293b");

            doc
                .fillColor("#ffffff")
                .fontSize(12)
                .font("Helvetica-Bold")
                .text(title, 65, y + 8);

            doc.moveDown(2);
        };

        const field = (label, value) => {

            const y = doc.y;

            doc
                .font("Helvetica-Bold")
                .fontSize(10)
                .fillColor("#374151")
                .text(label, 60, y, {
                    continued: true
                });

            doc
                .font("Helvetica")
                .fillColor("#111827")
                .text(value || "N/A");

            doc.moveDown(0.4);
        };

        // ─────────────────────────────
        // DATOS PACIENTE
        // ─────────────────────────────

        section("DATOS DEL PACIENTE");

        field(
            "Nombre: ",
            `${row.nombre || ""} ${row.apellido || ""}`
        );

        field(
            "Documento: ",
            `${row.tipo_documento || ""} ${row.numero_documento || ""}`
        );

        field(
            "Edad: ",
            edad !== "N/A"
                ? `${edad} años`
                : "N/A"
        );

        field("Género: ", row.genero);

        field("Tipo de sangre: ", row.tipo_sangre);

        field("EPS: ", row.eps);

        field("Régimen: ", row.regimen);

        field("Teléfono: ", row.telefono);

        field("Correo: ", row.email);

        field("Ciudad: ", row.ciudad);

        // ─────────────────────────────
        // ESPECIALISTA
        // ─────────────────────────────

        section("ESPECIALISTA");

        field(
            "Especialista: ",
            row.esp_nombre
                ? `Dr/a. ${row.esp_nombre} ${row.esp_apellido}`
                : "N/A"
        );

        // ─────────────────────────────
        // HISTORIA
        // ─────────────────────────────

        section("HISTORIA CLÍNICA");

        field(
            "Motivo de consulta: ",
            row.motivo_consulta
        );

        field(
            "Enfermedad actual: ",
            row.enfermedad_actual
        );


        field(
            "Presión arterial: ",
            row.presion_arterial
        );

        field(
            "Frecuencia cardíaca: ",
            row.frecuencia_cardiaca
                ? `${row.frecuencia_cardiaca} bpm`
                : "N/A"
        );

        field(
            "Frecuencia respiratoria: ",
            row.frecuencia_respiratoria
                ? `${row.frecuencia_respiratoria} rpm`
                : "N/A"
        );

        field(
            "Temperatura: ",
            row.temperatura
                ? `${row.temperatura} °C`
                : "N/A"
        );

        // ─────────────────────────────
        // DIAGNÓSTICO
        // ─────────────────────────────

        field(
            "Código CIE-10: ",
            row.codigo_cie10
        );

        field(
            "Diagnóstico: ",
            row.diagnostico
        );

        // ─────────────────────────────
        // TRATAMIENTO
        // ─────────────────────────────


        field(
            "Plan de tratamiento: ",
            row.tratamiento
        );

        // ─────────────────────────────
        // FOOTER
        // ─────────────────────────────

        doc.moveDown(2);

        doc
            .moveTo(50, doc.y)
            .lineTo(550, doc.y)
            .strokeColor("#cbd5e1")
            .stroke();

        doc.moveDown(0.7);

        doc
            .fontSize(8)
            .fillColor("#94a3b8")
            .font("Helvetica")
            .text(
                `Documento generado el ${new Date().toLocaleString("es-CO")}`,
                {
                    align: "center"
                }
            );

        doc.moveDown(0.3);

        doc
            .fontSize(8)
            .fillColor("#94a3b8")
            .text(
                "SaludNova © Sistema de Gestión Clínica",
                {
                    align: "center"
                }
            );

        doc.end();

    } catch (error) {

        console.error("Error generando PDF:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error generando PDF"
        });
    }
};

module.exports = {
    getEspecialidades,
    getEspecialistasPorEspecialidad,
    agendarCita,
    getCitasPaciente,
    cancelarCita,
    reprogramarCita,
    getPacientePorUsuario,
    getEspecialistaPorUsuario,
    getCitasEspecialista,
    getConsultaPorCita,
    guardarHistoria,
    calcularEdad,
    getDiasDisponiblesMes,
    getHorariosDisponibles,
    generarPDFHistoria
};
