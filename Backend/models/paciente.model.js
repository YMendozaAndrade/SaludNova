const db = require("../DB/mysql");

const Paciente = {
    registrar: async (datos) => {
        const sqlUser = `INSERT INTO USUARIO 
                (tipo_documento, numero_documento, nombre, apellido, email, telefono, password, genero, estado, ciudad, id_rol, fecha_nacimiento) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

        const resUser = await db.executeQuery(sqlUser, [
            datos.tipo_Documento ?? null,
            datos.numero_Documento ?? null,
            datos.nombre ?? null,
            datos.apellido ?? null,
            datos.email ?? null,
            datos.telefono ?? null,
            datos.password ?? null,
            datos.genero ?? null,
            1, // estado fijo
            datos.ciudad ?? null,
            1, // id_rol fijo
            datos.fecha_Nacimiento ?? null
        ]);

        const newUserId = resUser.insertId;

        const sqlPaciente = `
            INSERT INTO PACIENTE (tipo_sangre, id_usuario, eps, id_regimen) 
            VALUES (?, ?, ?, ?)
        `;

        return await db.executeQuery(sqlPaciente, [
            datos.tipo_Sangre ?? null,
            newUserId,
            datos.eps ?? null,
            datos.id_Regimen ?? null
        ]);
    },
};

module.exports = Paciente;
