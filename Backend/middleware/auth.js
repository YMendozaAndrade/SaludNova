const { verificarToken } = require("../helpers/jwt");

function autenticar(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({ ok: false, mensaje: "Token requerido" });
    }
    try {
        const token = header.split(" ")[1];
        const decoded = verificarToken(token);
        req.usuario = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ ok: false, mensaje: "Token inválido o expirado" });
    }
}

function autorizar(...roles) {
    return (req, res, next) => {
        if (!req.usuario || !roles.includes(req.usuario.id_rol)) {
            return res.status(403).json({ ok: false, mensaje: "Acceso denegado" });
        }
        next();
    };
}

module.exports = { autenticar, autorizar };
