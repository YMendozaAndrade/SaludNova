const jwt = require("jsonwebtoken");
const SECRET = process.env.JWT_SECRET || "SaludNova2026SecretKey";

function generarToken(usuario) {
    return jwt.sign(
        { id: usuario.id_usuario, email: usuario.email, id_rol: usuario.id_rol },
        SECRET,
        { expiresIn: "24h" }
    );
}

function verificarToken(token) {
    return jwt.verify(token, SECRET);
}

module.exports = { generarToken, verificarToken };
