const bcrypt = require("bcryptjs");
const db = require("../DB/mysql");
const nodemailer = require("nodemailer");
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

const solicitarRecuperacion = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ ok: false, mensaje: "El correo es obligatorio" });
        }

        const usuarios = await db.executeQuery("SELECT id_usuario, nombre FROM USUARIO WHERE email = ?", [email]);
        if (usuarios.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "No existe una cuenta con ese correo electrónico" });
        }

        const user = usuarios[0];
        const codigo = String(Math.floor(100000 + Math.random() * 900000));
        const expira = new Date(Date.now() + 15 * 60 * 1000);

        await db.executeQuery(
            "UPDATE USUARIO SET reset_token = ?, reset_expira = ? WHERE id_usuario = ?",
            [codigo, expira, user.id_usuario]
        );

        try {
            await transporter.sendMail({
                from: `"SaludNova" <${process.env.SMTP_USER}>`,
                to: email,
                subject: "Código de recuperación - SaludNova",
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #f4f7fc; padding: 32px; border-radius: 16px;">
                        <h2 style="color: #1a56db; margin: 0 0 16px;">Recuperación de contraseña</h2>
                        <p style="color: #374151; font-size: 14px; line-height: 1.6;">Hola <strong>${user.nombre}</strong>,</p>
                        <p style="color: #374151; font-size: 14px; line-height: 1.6;">Has solicitado restablecer tu contraseña. Usa el siguiente código:</p>
                        <div style="background: #ffffff; border: 2px dashed #1a56db; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
                            <span style="font-size: 36px; font-weight: 800; color: #1a56db; letter-spacing: 8px;">${codigo}</span>
                        </div>
                        <p style="color: #6b7280; font-size: 12px;">Este código expira en 15 minutos. Si no solicitaste este cambio, ignora este mensaje.</p>
                    </div>
                `
            });
            res.json({ ok: true, mensaje: "Código enviado a tu correo electrónico" });
        } catch (emailError) {
            console.error("Error enviando email:", emailError.message);
            console.log("=== CÓDIGO DE RECUPERACIÓN (fallback) ===");
            console.log(`Email: ${email} | Código: ${codigo}`);
            console.log("==========================================");
            res.json({ ok: true, mensaje: `Código de recuperación: ${codigo}`, codigo });
        }
    } catch (error) {
        console.error("Error en solicitarRecuperacion:", error);
        res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

const restablecerPassword = async (req, res) => {
    try {
        const { email, codigo, password } = req.body;

        if (!email || !codigo || !password) {
            return res.status(400).json({ ok: false, mensaje: "Todos los campos son obligatorios" });
        }

        const usuarios = await db.executeQuery(
            "SELECT id_usuario, reset_token, reset_expira FROM USUARIO WHERE email = ?",
            [email]
        );

        if (usuarios.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Usuario no encontrado" });
        }

        const user = usuarios[0];

        if (!user.reset_token || user.reset_token !== codigo) {
            return res.status(400).json({ ok: false, mensaje: "Código inválido" });
        }

        if (new Date() > new Date(user.reset_expira)) {
            return res.status(400).json({ ok: false, mensaje: "El código ha expirado. Solicita uno nuevo." });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await db.executeQuery(
            "UPDATE USUARIO SET password = ?, reset_token = NULL, reset_expira = NULL WHERE id_usuario = ?",
            [hashedPassword, user.id_usuario]
        );

        res.json({ ok: true, mensaje: "Contraseña restablecida correctamente" });
    } catch (error) {
        console.error("Error en restablecerPassword:", error);
        res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = {
    solicitarRecuperacion,
    restablecerPassword
};
