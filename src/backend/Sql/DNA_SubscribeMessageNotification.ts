// /*
// Kullanıcıya bildirim göndermek için izlenecek mantık aşağıdaki gibidir:

// - [DiscussionTopic]: Forum konularını içeren tablodur.
// - [DiscussionPosting]: Bu konular altına yapılan yorumları barındırır.
// - [NotifySubscriptionRecipient]: Abonelik bilgilerini içerir.
//     - Bu tabloda `subscriberType = 10` olan kayıtlar sadece kullanıcı aboneliklerini temsil eder.
//     - `idA3A4` sütunu, abone olan kullanıcının sistem ID’sini tutar.
//     - Giriş yapan kullanıcı LDAP üzerinden alınır → `wtuser` → sistem ID’si → bu tabloya eşitlenerek kullanıcının abonelikleri listelenir.
//     - Kullanıcının birden fazla aboneliği olabilir ancak bu senaryoda sadece 1 abonelik varmış gibi işlem yapılacak.

// - Her abonelik için:
//     - [NotifySubscriptionRecipient].[idA3B4] değeri alınır.
//     - [NotifySubscriptionTarget] tablosuna gidilerek bu değer `idA3B4` sütununda eşitlenir.
//     - Buradan `idA3A4` sütunu üzerinden ilgili hedefin tipi alınır. Örneğin: `wt.workflow.forum.DiscussionPosting`.
//     - Elde edilen değer, [DiscussionPosting].[idA2A2] ile eşleştirilerek yorum kaydına ulaşılır.

// - Geriye [DiscussionPosting] ve [DiscussionTopic] tabloları arasında bir ilişkilendirme kalır.
//     - Bu ilişki henüz netleştirilmemiştir.
//     - İleride `idA3domainRef` gibi ortak alanlar ya da doğrudan konu başlığı (topic) üzerinden ilişki kurulabilir.
//     - Amaç: Kullanıcı abone olduğu konuya başka bir kullanıcı yorum yaparsa bildirim almasıdır.
// */

// // Des_WorkItems.ts - Tamamen güncellenmiş versiyon
// import sql from 'mssql';
// import * as fs from 'fs';

// import { getConfigPath } from '../../lib/getConfigPath';

// const configPath = getConfigPath();
// const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));




// // You may need to adjust the import path based on your project structure
// import { WTUser } from '../Models/WTUsersModel';

// export interface SubscribeMesageNotification{
//     message:string;
//     subject:string;
//     person:WTUser[];
// }
// export interface sqlResponseModel {
//     user: string;
//     password: string;
//     server: string;
//     port: number;
//     database: string;
//     schema:string;
//     options: sqlResponseOptionsModel;
// }

// export interface sqlResponseOptionsModel {
//     encrypt: boolean;
//     trustServerCertificate: boolean;
// }

// export async function DbConfig(databaseName: string | null): Promise<sqlResponseModel> {
//     const dbConfig: sqlResponseModel = {
//         user: config.sql.username,
//         password: config.sql.password,
//         server: config.sql.host,
//         port: parseInt(config.sql.port, 10),
//         database: databaseName ?? config.sql.database,
//         schema:config.sql.schema,
//         options: {
//             encrypt: false,
//             trustServerCertificate: true
//         }
//     };

//     return dbConfig;
// }

// export async function getSubTriggerData() {
//     const dbConfig = await DbConfig(null);

//     const pool = new sql.ConnectionPool(dbConfig);
//     await pool.connect();

//     // DİKKAT: Burada veritabanı ve şema isimleri dinamik olarak string'e gömülüyor
//     // Bu değerlerin güvenilir olduğundan emin olmalısın!
//     const query = `SELECT * FROM [${dbConfig.database}].[${dbConfig.schema}].[DNA_SubScribeNotify]`;

//     const result = await pool.request().query(query);
//     await pool.close();

//     return result.recordset.length > 0 ? result.recordset[0] : null;
// }

