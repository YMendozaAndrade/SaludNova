const db = require("../DB/mysql");
const PDFDocument = require("pdfkit");
const nodemailer = require("nodemailer");
const { calcularEdad } = require("../helpers/utils");
require("dotenv").config();

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

const getDashboardStats = async (req, res) => {
    try {
        const totalPacientes = await db.executeQuery("SELECT COUNT(*) as total FROM PACIENTE p INNER JOIN USUARIO u ON p.id_usuario = u.id_usuario WHERE u.estado = 1");
        const totalEspecialistas = await db.executeQuery("SELECT COUNT(*) as total FROM ESPECIALISTA e INNER JOIN USUARIO u ON e.id_usuario = u.id_usuario WHERE u.estado = 1");

        const mesActual = new Date().getMonth() + 1;
        const anioActual = new Date().getFullYear();
        const citasMes = await db.executeQuery(
            "SELECT COUNT(*) as total FROM CITA WHERE MONTH(fecha) = ? AND YEAR(fecha) = ?",
            [mesActual, anioActual]
        );
        const totalIngresos = await db.executeQuery(
            "SELECT SUM(monto_cents) as total FROM PAGO WHERE estado = 'aprobada'"
        );

        const ingresosMensual = await db.executeQuery(
            "SELECT SUM(monto_cents) as total FROM PAGO WHERE estado = 'aprobada' AND MONTH(fecha_creacion) = ? AND YEAR(fecha_creacion) = ?",
            [mesActual, anioActual]
        );

        res.json({
            ok: true,
            data: {
                totalPacientes: totalPacientes[0].total || 0,
                totalEspecialistas: totalEspecialistas[0].total || 0,
                citasMes: citasMes[0].total || 0,
                totalIngresos: totalIngresos[0].total || 0,
                ingresosMensual: ingresosMensual[0].total || 0
            }
        });
    } catch (error) {
        console.error("Error en dashboard:", error);
        res.status(500).json({ ok: false, mensaje: "Error obteniendo estadisticas" });
    }
};

const getReporteCitasMensual = async (req, res) => {
    try {
        const { mes, anio } = req.query;
        const mesFiltro = mes || new Date().getMonth() + 1;
        const anioFiltro = anio || new Date().getFullYear();

        const citas = await db.executeQuery(`
            SELECT C.id_cita, C.fecha, C.hora_fin, C.estado,
                   U.nombre as paciente_nombre, U.apellido as paciente_apellido,
                   U.email as paciente_email, U.numero_documento,
                   E.nombre as especialidad,
                   U2.nombre as especialista_nombre, U2.apellido as especialista_apellido
            FROM CITA C
            INNER JOIN PACIENTE P ON C.id_paciente = P.id_paciente
            INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario
            INNER JOIN ESPECIALISTA ES ON C.id_especialista = ES.id_especialista
            INNER JOIN USUARIO U2 ON ES.id_usuario = U2.id_usuario
            INNER JOIN ESPECIALIDAD E ON ES.id_especialidad = E.id_especialidad
            WHERE MONTH(C.fecha) = ? AND YEAR(C.fecha) = ?
            ORDER BY C.fecha DESC
        `, [mesFiltro, anioFiltro]);

        res.json({ ok: true, data: citas, total: citas.length });
    } catch (error) {
        console.error("Error reporte citas:", error);
        res.status(500).json({ ok: false, mensaje: "Error generando reporte" });
    }
};

const _pdfHeader = (doc, title, subtitle) => {
    doc.rect(0, 0, 612, 80).fill("#0f172a");
    doc.fillColor("#ffffff").fontSize(24).font("Helvetica-Bold").text("SALUDNOVA", 50, 25);
    doc.fontSize(11).font("Helvetica").fillColor("#94a3b8").text(title, 50, 52);

    doc.fillColor("#f8fafc");
    doc.moveDown(3.5);
};

const _pdfSection = (doc, title) => {
    doc.moveDown(0.8);
    const y = doc.y;
    doc.roundedRect(50, y, 512, 26, 6).fill("#1e293b");
    doc.fillColor("#ffffff").fontSize(11).font("Helvetica-Bold").text(title, 60, y + 7);
    doc.moveDown(1.8);
};

const _pdfField = (doc, label, value) => {
    const y = doc.y;
    doc.font("Helvetica-Bold").fontSize(9).fillColor("#94a3b8").text(label, 55, y, { continued: true });
    doc.font("Helvetica").fillColor("#f1f5f9").text(` ${value || "N/A"}`);
    doc.moveDown(0.35);
};

const _pdfFooter = (doc) => {
    doc.moveDown(1.5);
    doc.moveTo(50, doc.y).lineTo(562, doc.y).strokeColor("#334155").stroke();
    doc.moveDown(0.5);
    doc.fontSize(7).fillColor("#64748b").font("Helvetica").text(
        `Generado el ${new Date().toLocaleString("es-CO")} — SaludNova © Sistema de Gestión Clínica`,
        { align: "center" }
    );
};

const generarPDFCitas = async (req, res) => {
    try {
        const { mes, anio } = req.query;
        const mesFiltro = parseInt(mes) || new Date().getMonth() + 1;
        const anioFiltro = parseInt(anio) || new Date().getFullYear();

        const citas = await db.executeQuery(`
            SELECT C.id_cita, C.fecha, C.estado,
                   U.nombre as paciente_nombre, U.apellido as paciente_apellido,
                   U.numero_documento, E.nombre as especialidad,
                   U2.nombre as especialista_nombre, U2.apellido as especialista_apellido
            FROM CITA C
            INNER JOIN PACIENTE P ON C.id_paciente = P.id_paciente
            INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario
            INNER JOIN ESPECIALISTA ES ON C.id_especialista = ES.id_especialista
            INNER JOIN USUARIO U2 ON ES.id_usuario = U2.id_usuario
            INNER JOIN ESPECIALIDAD E ON ES.id_especialidad = E.id_especialidad
            WHERE MONTH(C.fecha) = ? AND YEAR(C.fecha) = ?
            ORDER BY C.fecha DESC
        `, [mesFiltro, anioFiltro]);

        const nombresMeses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        const mesNombre = nombresMeses[mesFiltro - 1] || "Desconocido";

        const doc = new PDFDocument({ margin: 50, size: "A4" });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=reporte_citas_${mesFiltro}_${anioFiltro}.pdf`);
        doc.pipe(res);

        _pdfHeader(doc, `Reporte de Citas — ${mesNombre} ${anioFiltro}`);

        if (citas.length === 0) {
            doc.fontSize(11).fillColor("#475569").text("No se encontraron citas para este período.", { align: "center" });
            _pdfFooter(doc);
            doc.end();
            return;
        }

        _pdfSection(doc, "RESUMEN DE CITAS");

        const colWidths = [28, 85, 130, 105, 105, 50];
        const startX = 52;
        const headers = ["#", "Fecha", "Paciente", "Documento", "Especialidad", "Estado"];

        doc.roundedRect(50, doc.y - 4, 512, 22, 5).fill("#1e293b");
        let xPos = startX;
        doc.fontSize(7.5).font("Helvetica-Bold").fillColor("#f1f5f9");
        headers.forEach((h, i) => {
            doc.text(h, xPos, doc.y, { width: colWidths[i], align: "left" });
            xPos += colWidths[i];
        });
        doc.y += 18;
        doc.moveDown(0.3);

        citas.forEach((c, i) => {
            if (doc.y > 730) { doc.addPage(); }
            if (i % 2 === 0) {
                doc.opacity(0.04).roundedRect(50, doc.y - 2, 512, 18, 3).fill("#ffffff").opacity(1);
            }
            xPos = startX;
            const row = [
                String(i + 1),
                new Date(c.fecha).toLocaleDateString("es-CO"),
                `${c.paciente_nombre} ${c.paciente_apellido}`,
                c.numero_documento,
                c.especialidad,
                c.estado
            ];
            doc.fontSize(7).font("Helvetica").fillColor("#475569");
            row.forEach((val, j) => {
                doc.text(val.substring(0, 28), xPos, doc.y, { width: colWidths[j], align: "left" });
                xPos += colWidths[j];
            });
            doc.moveDown(0.65);
        });

        doc.moveDown(0.5);
        doc.roundedRect(50, doc.y, 512, 22, 5).fill("#0f172a");
        doc.fillColor("#f8fafc").fontSize(9).font("Helvetica-Bold").text(
            `Total de citas: ${citas.length}`,
            55, doc.y + 6
        );
        doc.y += 18;

        _pdfFooter(doc);
        doc.end();
    } catch (error) {
        console.error("Error generando PDF citas:", error);
        res.status(500).json({ ok: false, mensaje: "Error generando PDF" });
    }
};

const enviarReporteCitasCorreo = async (req, res) => {
    try {
        const { correo, mes, anio } = req.body;
        if (!correo) return res.status(400).json({ ok: false, mensaje: "Correo requerido" });

        const mesFiltro = parseInt(mes) || new Date().getMonth() + 1;
        const anioFiltro = parseInt(anio) || new Date().getFullYear();
        const nombresMeses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        const mesNombre = nombresMeses[mesFiltro - 1];

        const citas = await db.executeQuery(`
            SELECT C.id_cita, C.fecha, C.estado,
                   U.nombre as paciente_nombre, U.apellido as paciente_apellido,
                   U.numero_documento, E.nombre as especialidad,
                   U2.nombre as especialista_nombre, U2.apellido as especialista_apellido
            FROM CITA C
            INNER JOIN PACIENTE P ON C.id_paciente = P.id_paciente
            INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario
            INNER JOIN ESPECIALISTA ES ON C.id_especialista = ES.id_especialista
            INNER JOIN USUARIO U2 ON ES.id_usuario = U2.id_usuario
            INNER JOIN ESPECIALIDAD E ON ES.id_especialidad = E.id_especialidad
            WHERE MONTH(C.fecha) = ? AND YEAR(C.fecha) = ?
            ORDER BY C.fecha DESC
        `, [mesFiltro, anioFiltro]);

        let htmlTabla = citas.map(c => `
            <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${c.id_cita}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${new Date(c.fecha).toLocaleDateString("es-CO")}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${c.paciente_nombre} ${c.paciente_apellido}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${c.numero_documento}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${c.especialidad}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">
                    <span style="background: ${c.estado === 'agendada' ? '#d1fae5' : '#fee2e2'}; color: ${c.estado === 'agendada' ? '#065f46' : '#991b1b'}; padding: 2px 8px; border-radius: 12px; font-size: 11px;">${c.estado}</span>
                </td>
            </tr>
        `).join("");

        const doc = new PDFDocument({ margin: 50, size: "A4" });
        const chunks = [];
        doc.on("data", chunk => chunks.push(chunk));
        doc.on("end", async () => {
            const pdfBuffer = Buffer.concat(chunks);
            try {
                await transporter.sendMail({
                    from: `"SaludNova" <${process.env.SMTP_USER}>`,
                    to: correo,
                    subject: `Reporte de Citas - ${mesNombre} ${anioFiltro}`,
                    html: `
                        <div style="font-family: Arial; max-width: 700px; margin: 0 auto;">
                            <h2 style="color: #1a56db;">Reporte de Citas - ${mesNombre} ${anioFiltro}</h2>
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr style="background: #1a56db;">
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">ID</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">Fecha</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">Paciente</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">Documento</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">Especialidad</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: center;">Estado</th>
                                </tr>
                                ${htmlTabla}
                            </table>
                            <p style="margin-top: 20px; color: #6b7280; font-size: 12px;">Total: ${citas.length} citas</p>
                        </div>
                    `,
                    attachments: [{ filename: `reporte_citas_${mesFiltro}_${anioFiltro}.pdf`, content: pdfBuffer }]
                });
                res.json({ ok: true, mensaje: "Reporte enviado exitosamente" });
            } catch (emailError) {
                console.error("Error enviando email:", emailError.message);
                res.json({ ok: false, mensaje: "Error al enviar el correo. Verifica las credenciales SMTP." });
            }
        });

        _pdfHeader(doc, `Reporte de Citas — ${mesNombre} ${anioFiltro}`, "");
        _pdfSection(doc, "LISTADO DE CITAS");
        citas.forEach((c, i) => {
            if (doc.y > 730) doc.addPage();
            if (i % 2 === 0) doc.opacity(0.04).roundedRect(50, doc.y - 2, 512, 18, 3).fill("#ffffff").opacity(1);
            doc.fontSize(8).font("Helvetica").fillColor("#475569").text(
                `${i + 1}. ${new Date(c.fecha).toLocaleDateString("es-CO")} — ${c.paciente_nombre} ${c.paciente_apellido} — ${c.especialidad} — ${c.estado}`
            );
            doc.moveDown(0.6);
        });
        doc.moveDown(0.5);
        doc.roundedRect(50, doc.y, 512, 22, 5).fill("#0f172a");
        doc.fillColor("#f8fafc").fontSize(9).font("Helvetica-Bold").text(
            `Total: ${citas.length} citas`, 55, doc.y + 6
        );
        _pdfFooter(doc);
        doc.end();
    } catch (error) {
        console.error("Error enviando reporte:", error);
        res.status(500).json({ ok: false, mensaje: "Error enviando correo" });
    }
};

const getReportePagos = async (req, res) => {
    try {
        const { mes, anio } = req.query;
        let sql = `
            SELECT P.*, U.nombre, U.apellido, U.email, U.numero_documento,
                   E.nombre as especialidad
            FROM PAGO P
            INNER JOIN PACIENTE PA ON P.id_paciente = PA.id_paciente
            INNER JOIN USUARIO U ON PA.id_usuario = U.id_usuario
            LEFT JOIN CITA C ON P.id_cita = C.id_cita
            LEFT JOIN ESPECIALISTA ES ON C.id_especialista = ES.id_especialista
            LEFT JOIN ESPECIALIDAD E ON ES.id_especialidad = E.id_especialidad
        `;
        const params = [];
        if (mes && anio) {
            sql += " WHERE MONTH(P.fecha_creacion) = ? AND YEAR(P.fecha_creacion) = ?";
            params.push(parseInt(mes), parseInt(anio));
        }
        sql += " ORDER BY P.fecha_creacion DESC";

        const pagos = await db.executeQuery(sql, params);
        res.json({ ok: true, data: pagos });
    } catch (error) {
        console.error("Error reporte pagos:", error);
        res.status(500).json({ ok: false, mensaje: "Error generando reporte" });
    }
};

const generarPDFPagos = async (req, res) => {
    try {
        const { mes, anio } = req.query;
        let sql = `
            SELECT P.*, U.nombre, U.apellido, U.email, U.numero_documento,
                   E.nombre as especialidad
            FROM PAGO P
            INNER JOIN PACIENTE PA ON P.id_paciente = PA.id_paciente
            INNER JOIN USUARIO U ON PA.id_usuario = U.id_usuario
            LEFT JOIN CITA C ON P.id_cita = C.id_cita
            LEFT JOIN ESPECIALISTA ES ON C.id_especialista = ES.id_especialista
            LEFT JOIN ESPECIALIDAD E ON ES.id_especialidad = E.id_especialidad
        `;
        const params = [];
        if (mes && anio) {
            sql += " WHERE MONTH(P.fecha_creacion) = ? AND YEAR(P.fecha_creacion) = ?";
            params.push(parseInt(mes), parseInt(anio));
        }
        sql += " ORDER BY P.fecha_creacion DESC";
        const pagos = await db.executeQuery(sql, params);

        const doc = new PDFDocument({ margin: 50, size: "A4" });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=reporte_pagos_${mes || "total"}_${anio || "total"}.pdf`);
        doc.pipe(res);

        const titulo = mes && anio
            ? `Reporte de Pagos — ${mes}/${anio}`
            : "Reporte de Pagos — General";
        _pdfHeader(doc, titulo);

        if (pagos.length === 0) {
            doc.fontSize(11).fillColor("#475569").text("No se encontraron pagos para este período.", { align: "center" });
            _pdfFooter(doc);
            doc.end();
            return;
        }

        _pdfSection(doc, "RESUMEN DE PAGOS");

        const colWidths = [30, 100, 120, 80, 65, 85];
        const startX = 52;
        const headers = ["ID", "Paciente", "Email", "Concepto", "Estado", "Monto"];

        doc.roundedRect(50, doc.y - 4, 512, 22, 5).fill("#1e293b");
        let xPos = startX;
        doc.fontSize(7.5).font("Helvetica-Bold").fillColor("#f1f5f9");
        headers.forEach((h, i) => {
            doc.text(h, xPos, doc.y, { width: colWidths[i], align: "left" });
            xPos += colWidths[i];
        });
        doc.y += 18;
        doc.moveDown(0.3);

        pagos.forEach((p, i) => {
            if (doc.y > 730) doc.addPage();
            if (i % 2 === 0) {
                doc.opacity(0.04).roundedRect(50, doc.y - 2, 512, 18, 3).fill("#ffffff").opacity(1);
            }
            xPos = startX;
            const row = [
                String(p.id_pago),
                `${p.nombre} ${p.apellido}`.substring(0, 22),
                (p.email || "").substring(0, 24),
                (p.concepto || "").substring(0, 14),
                p.estado,
                `$${(p.monto_cents / 100).toLocaleString("es-CO")}`
            ];
            doc.fontSize(7).font("Helvetica").fillColor("#475569");
            row.forEach((val, j) => {
                doc.text(val, xPos, doc.y, { width: colWidths[j], align: "left" });
                xPos += colWidths[j];
            });
            doc.moveDown(0.6);
        });

        const total = pagos.reduce((sum, p) => sum + (p.estado === "aprobada" ? p.monto_cents : 0), 0);
        const totalGeneral = pagos.reduce((sum, p) => sum + p.monto_cents, 0);

        doc.moveDown(0.5);
        doc.roundedRect(50, doc.y, 512, 40, 5).fill("#0f172a");
        doc.fillColor("#22c55e").fontSize(9).font("Helvetica-Bold").text(
            `Total aprobado: $${(total / 100).toLocaleString("es-CO")} COP`,
            55, doc.y + 6
        );
        doc.fillColor("#94a3b8").fontSize(8).font("Helvetica").text(
            `Total general (incluye pendientes): $${(totalGeneral / 100).toLocaleString("es-CO")} COP`,
            55, doc.y + 4
        );
        doc.y += 30;

        _pdfFooter(doc);
        doc.end();
    } catch (error) {
        console.error("Error generando PDF pagos:", error);
        res.status(500).json({ ok: false, mensaje: "Error generando PDF" });
    }
};

const enviarReporteCorreo = async (req, res) => {
    try {
        const { correo, mes, anio } = req.body;
        if (!correo) return res.status(400).json({ ok: false, mensaje: "Correo requerido" });

        let sql = `
            SELECT P.*, U.nombre, U.apellido, U.email, U.numero_documento,
                   E.nombre as especialidad
            FROM PAGO P
            INNER JOIN PACIENTE PA ON P.id_paciente = PA.id_paciente
            INNER JOIN USUARIO U ON PA.id_usuario = U.id_usuario
            LEFT JOIN CITA C ON P.id_cita = C.id_cita
            LEFT JOIN ESPECIALISTA ES ON C.id_especialista = ES.id_especialista
            LEFT JOIN ESPECIALIDAD E ON ES.id_especialidad = E.id_especialidad
        `;
        const params = [];
        if (mes && anio) {
            sql += " WHERE MONTH(P.fecha_creacion) = ? AND YEAR(P.fecha_creacion) = ?";
            params.push(parseInt(mes), parseInt(anio));
        }
        sql += " ORDER BY P.fecha_creacion DESC";
        const pagos = await db.executeQuery(sql, params);

        const total = pagos.reduce((sum, p) => sum + p.monto_cents, 0);
        const totalAprobados = pagos.filter(p => p.estado === "aprobada").reduce((sum, p) => sum + p.monto_cents, 0);

        let htmlTabla = pagos.map(p => `
            <tr>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${p.id_pago}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${p.nombre} ${p.apellido}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${p.numero_documento || "N/A"}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${p.concepto || "N/A"}</td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">
                    <span style="background: ${p.estado === 'aprobada' ? '#d1fae5' : '#fee2e2'}; color: ${p.estado === 'aprobada' ? '#065f46' : '#991b1b'}; padding: 2px 8px; border-radius: 12px; font-size: 11px;">${p.estado}</span>
                </td>
                <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${(p.monto_cents / 100).toLocaleString('es-CO')}</td>
            </tr>
        `).join("");

        const doc = new PDFDocument({ margin: 50, size: "A4" });
        const chunks = [];
        doc.on("data", chunk => chunks.push(chunk));
        doc.on("end", async () => {
            const pdfBuffer = Buffer.concat(chunks);
            try {
                await transporter.sendMail({
                    from: `"SaludNova" <${process.env.SMTP_USER}>`,
                    to: correo,
                    subject: `Reporte de Pagos - SaludNova`,
                    html: `
                        <div style="font-family: Arial; max-width: 700px; margin: 0 auto;">
                            <h2 style="color: #1a56db;">Reporte de Pagos</h2>
                            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px; text-align: center; margin-bottom: 20px;">
                                <p style="margin: 0; font-size: 12px; color: #16a34a; font-weight: 600;">Total Aprobado</p>
                                <p style="margin: 4px 0 0; font-size: 28px; font-weight: 800; color: #16a34a;">$${totalAprobados.toLocaleString('es-CO')} COP</p>
                            </div>
                            <table style="width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e5e7eb; border-radius: 8px;">
                                <tr style="background: #1a56db;">
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">ID</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">Paciente</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">Documento</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: left;">Concepto</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: center;">Estado</th>
                                    <th style="padding: 8px; color: #fff; font-size: 11px; text-align: right;">Monto</th>
                                </tr>
                                ${htmlTabla}
                            </table>
                            <p style="margin-top: 20px; color: #6b7280; font-size: 12px;">Total general: $${total.toLocaleString('es-CO')} COP</p>
                        </div>
                    `,
                    attachments: [{ filename: "reporte_pagos_saludnova.pdf", content: pdfBuffer }]
                });
                res.json({ ok: true, mensaje: `Reporte enviado exitosamente a ${correo}` });
            } catch (emailError) {
                console.error("Error enviando email:", emailError.message);
                res.json({ ok: false, mensaje: "Error al enviar el correo. Verifica las credenciales SMTP." });
            }
        });

        _pdfHeader(doc, "Reporte de Pagos", "");
        _pdfSection(doc, "LISTADO DE PAGOS");
        pagos.forEach((p, i) => {
            if (doc.y > 730) doc.addPage();
            if (i % 2 === 0) doc.opacity(0.04).roundedRect(50, doc.y - 2, 512, 18, 3).fill("#ffffff").opacity(1);
            doc.fontSize(8).font("Helvetica").fillColor("#475569").text(
                `#${p.id_pago} | ${p.nombre} ${p.apellido} | ${p.estado} | $${(p.monto_cents / 100).toLocaleString("es-CO")}`
            );
            doc.moveDown(0.6);
        });
        doc.moveDown(0.5);
        doc.roundedRect(50, doc.y, 512, 22, 5).fill("#0f172a");
        doc.fillColor("#22c55e").fontSize(9).font("Helvetica-Bold").text(
            `Total aprobado: $${(totalAprobados / 100).toLocaleString("es-CO")} COP`, 55, doc.y + 6
        );
        _pdfFooter(doc);
        doc.end();
    } catch (error) {
        console.error("Error enviando reporte de pagos:", error);
        res.status(500).json({ ok: false, mensaje: "Error enviando correo" });
    }
};

const getHistorialPaciente = async (req, res) => {
    try {
        const { documento } = req.query;
        if (!documento) return res.status(400).json({ ok: false, mensaje: "Documento o nombre requerido" });

        const termino = `%${documento}%`;

        const rows = await db.executeQuery(`
            SELECT H.id_historia, H.motivo_consulta, H.diagnostico, H.tratamiento,
                   H.fecha_registro, H.codigo_cie10, H.presion_arterial,
                   CAST(H.frecuencia_cardiaca AS SIGNED) as frecuencia_cardiaca,
                   CAST(H.frecuencia_respiratoria AS SIGNED) as frecuencia_respiratoria,
                   CAST(H.temperatura AS DECIMAL(5,1)) as temperatura,
                   C.fecha as fecha_cita,
                   U.nombre as paciente_nombre, U.apellido as paciente_apellido,
                   U.numero_documento,
                   U2.nombre as esp_nombre, U2.apellido as esp_apellido
            FROM HISTORIA_CLINICA H
            INNER JOIN CITA C ON H.id_cita = C.id_cita
            INNER JOIN PACIENTE P ON C.id_paciente = P.id_paciente
            INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario
            LEFT JOIN ESPECIALISTA ES ON C.id_especialista = ES.id_especialista
            LEFT JOIN USUARIO U2 ON ES.id_usuario = U2.id_usuario
            WHERE U.numero_documento LIKE ? OR U.nombre LIKE ? OR U.apellido LIKE ?
            ORDER BY C.fecha DESC
        `, [termino, termino, termino]);

        if (rows.length === 0) return res.status(404).json({ ok: false, mensaje: "Paciente no encontrado o sin historial" });

        const clean = rows.map(r => ({
            ...r,
            frecuencia_cardiaca: r.frecuencia_cardiaca ? parseInt(r.frecuencia_cardiaca) : null,
            frecuencia_respiratoria: r.frecuencia_respiratoria ? parseInt(r.frecuencia_respiratoria) : null,
            temperatura: r.temperatura ? parseFloat(r.temperatura) : null
        }));

        res.json({ ok: true, data: clean });
    } catch (error) {
        console.error("Error en getHistorialPaciente:", error);
        res.status(500).json({ ok: false, mensaje: "Error obteniendo historial" });
    }
};

const getHistorialPdf = async (req, res) => {
    try {
        const { id_historia } = req.params;
        const rows = await db.executeQuery(`
            SELECT H.*,
                   U.nombre as paciente_nombre, U.apellido as paciente_apellido,
                   U.email as paciente_email, U.numero_documento,
                   U.fecha_nacimiento, U.telefono, U.genero, U.ciudad,
                   P.tipo_sangre, P.eps, R.regimen,
                   C.fecha as cita_fecha, C.estado as cita_estado,
                   E2.nombre as especialidad,
                   U2.nombre as especialista_nombre, U2.apellido as especialista_apellido,
                   ES.registro_medico
            FROM HISTORIA_CLINICA H
            INNER JOIN CITA C ON H.id_cita = C.id_cita
            INNER JOIN PACIENTE P ON C.id_paciente = P.id_paciente
            INNER JOIN USUARIO U ON P.id_usuario = U.id_usuario
            LEFT JOIN REGIMEN R ON P.id_regimen = R.id_regimen
            INNER JOIN ESPECIALISTA ES ON C.id_especialista = ES.id_especialista
            INNER JOIN USUARIO U2 ON ES.id_usuario = U2.id_usuario
            INNER JOIN ESPECIALIDAD E2 ON ES.id_especialidad = E2.id_especialidad
            WHERE H.id_historia = ?
        `, [id_historia]);

        if (rows.length === 0) return res.status(404).json({ ok: false, mensaje: "Historia no encontrada" });

        const r = rows[0];
        const edad = calcularEdad(r.fecha_nacimiento);
        const fechaConsulta = new Date(r.cita_fecha).toLocaleDateString("es-CO", {
            year: "numeric", month: "long", day: "numeric"
        });

        const doc = new PDFDocument({ margin: 50, size: "A4" });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=historia_${id_historia}.pdf`);
        doc.pipe(res);

        _pdfHeader(doc, "Historia Clínica");

        doc.roundedRect(50, doc.y, 512, 30, 8).fill("#1e293b");
        doc.fillColor("#f8fafc").fontSize(10).font("Helvetica-Bold").text(
            `Fecha de consulta: ${fechaConsulta}`, 65, doc.y - 24
        );
        doc.moveDown(2);

        _pdfSection(doc, "DATOS DEL PACIENTE");
        _pdfField(doc, "Nombre:", `${r.paciente_nombre} ${r.paciente_apellido}`);
        _pdfField(doc, "Documento:", `${r.numero_documento}`);
        _pdfField(doc, "Edad:", `${edad} años`);
        _pdfField(doc, "Género:", r.genero || "N/A");
        _pdfField(doc, "Tipo de sangre:", r.tipo_sangre || "N/A");
        _pdfField(doc, "EPS:", r.eps || "N/A");
        _pdfField(doc, "Régimen:", r.regimen || "N/A");
        _pdfField(doc, "Teléfono:", r.telefono || "N/A");
        _pdfField(doc, "Correo:", r.paciente_email);
        _pdfField(doc, "Ciudad:", r.ciudad || "N/A");

        _pdfSection(doc, "ESPECIALISTA");
        _pdfField(doc, "Especialista:", `Dr/a. ${r.especialista_nombre} ${r.especialista_apellido}`);
        _pdfField(doc, "Especialidad:", r.especialidad);
        _pdfField(doc, "Registro médico:", r.registro_medico);

        _pdfSection(doc, "HISTORIA CLÍNICA");
        _pdfField(doc, "Motivo de consulta:", r.motivo_consulta || "N/A");
        _pdfField(doc, "Enfermedad actual:", r.enfermedad_actual || "N/A");
        _pdfField(doc, "Presión arterial:", r.presion_arterial || "N/A");
        _pdfField(doc, "Frecuencia cardíaca:", r.frecuencia_cardiaca ? `${r.frecuencia_cardiaca} lpm` : "N/A");
        _pdfField(doc, "Frecuencia respiratoria:", r.frecuencia_respiratoria ? `${r.frecuencia_respiratoria} rpm` : "N/A");
        _pdfField(doc, "Temperatura:", r.temperatura ? `${r.temperatura} °C` : "N/A");

        _pdfSection(doc, "DIAGNÓSTICO");
        _pdfField(doc, "Código CIE-10:", r.codigo_cie10 || "N/A");
        _pdfField(doc, "Diagnóstico:", r.diagnostico || "N/A");

        _pdfSection(doc, "TRATAMIENTO");
        _pdfField(doc, "Plan de tratamiento:", r.tratamiento || "N/A");

        _pdfFooter(doc);
        doc.end();
    } catch (error) {
        console.error("Error generando PDF historia:", error);
        res.status(500).json({ ok: false, mensaje: "Error generando PDF" });
    }
};

module.exports = {
    getDashboardStats,
    getReporteCitasMensual,
    generarPDFCitas,
    enviarReporteCitasCorreo,
    getReportePagos,
    generarPDFPagos,
    enviarReporteCorreo,
    getHistorialPaciente,
    getHistorialPdf
};
