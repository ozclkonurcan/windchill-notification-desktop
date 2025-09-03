// Bu React içinde değil, Electron main process veya ayrı bir Node.js modülünde olmalı
import sql from 'mssql';

const config = {
  server: '192.168.1.11',
  user: 'oozcelik',
  password: 'Onur.!!35',
  database: 'testDatabase',
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let pool = null;

export async function getConnection() {
  if (!pool) {
    pool = new sql.ConnectionPool(config);
    await pool.connect();
  }
  return pool;
}

export async function closeConnection() {
  if (pool) {
    await pool.close();
    pool = null;
  }
}
