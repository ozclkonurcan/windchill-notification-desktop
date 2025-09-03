// import sql from 'mssql';
// import * as fs from 'fs';

// import { getConfigPath } from '../../lib/getConfigPath';

// import { WTUser } from '../Models/WTUsersModel';

// const configPath = getConfigPath();
// const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// export async function getWTUserByName(name: string): Promise<WTUser | null> {
//   const dbConfig = {
//     user: config.sql.username,
//     password: config.sql.password,
//     server: config.sql.host,
//     port: parseInt(config.sql.port, 10),
//     database: config.sql.database,
//     options: {
//       encrypt: false,
//       trustServerCertificate: true
//     }
//   };

//   await sql.connect(dbConfig);
  
//   const request = new sql.Request();
//   request.input('name', sql.NVarChar, name);
//   const result = await request.query<WTUser>(`SELECT TOP 1 * FROM ${config.sql.schema}.[WTUser] WHERE name = @name`);

//   // console.log("WTUser verileri:", result);
//   return result.recordset.length > 0 ? result.recordset[0] : null;
// }