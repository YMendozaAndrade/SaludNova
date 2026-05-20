const db = require('../DB/mysql');

const Usuario = {

    buscarPorEmail: async (email) => {

        const sql = `
            SELECT 
                U.*,
                E.id_especialista
            FROM USUARIO U
            LEFT JOIN ESPECIALISTA E
                ON U.id_usuario = E.id_usuario
            WHERE U.email = ?
        `;

        const rows = await db.executeQuery(sql, [email]);

        return rows[0];
    }

};

module.exports = Usuario;