const mysql = require('mysql2');
require('dotenv').config();

const dbPool = mysql.createPool({
    host: process.env.MYSQL_HOST,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    port: parseInt(process.env.MYSQL_PORT),
    ssl: {
        rejectUnauthorized: false
    },
    dateStrings: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

const promisePool = dbPool.promise();

async function executeQuery(sql, params) {
    try {
        const [results] = await promisePool.execute(sql, params);
        return results;
    } catch (error) {
        console.error('Error en la base de datos:', error.message);
        throw error;
    }
}

module.exports = { executeQuery };