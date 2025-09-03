// // Des_WorkItems.ts - Tamamen güncellenmiş versiyon
// import sql from 'mssql';
// import * as fs from 'fs';
// import { BrowserWindow } from 'electron';

// import { getConfigPath } from '../../lib/getConfigPath';
// import { WorkItem } from '../Models/WorkItem';



// const configPath = getConfigPath();
// const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// // Global değişkenler
// let isListening = false;
// let connectionPool: sql.ConnectionPool | null = null;
// let mainWindowRef: BrowserWindow | null = null;
// let pollingInterval: NodeJS.Timeout | null = null;


// interface WfAssignedActivityModel {

//   name: string;
//   instructions: string;

// }

// export async function ReadWfAssignedActivity(idA2A2:number):Promise<WfAssignedActivityModel | null> {
  
  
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

//   const pool = new sql.ConnectionPool(dbConfig);
//   await pool.connect();

//   const query = `
//     SELECT TOP 1 name, instructions 
//     FROM ${config.sql.schema}.WfAssignedActivity 
//     WHERE idA2A2 = @idA2A2
//   `;

//   const request = pool.request();
//   request.input('idA2A2', sql.Int, idA2A2);
  
//   const result = await request.query<WfAssignedActivityModel>(query);
  
//   await pool.close();
  
//   return result.recordset.length > 0 ? result.recordset[0] : null;
  
// }


// export async function readData(wtUserID: number, filter?: 'read' | 'unread' | 'archived' | 'unarchived'): Promise<WorkItem[]> {
//   const dbConfig = {
//     user: config.sql.username,
//     password: config.sql.password,
//     server: config.sql.host,
//     port: parseInt(config.sql.port, 10),
//     database: 'DesignTech_Notification',
//     options: {
//       encrypt: false,
//       trustServerCertificate: true
//     }
//   };

//   let condition = '';
  
//   if (filter) {
//     switch (filter) {
//       case 'read':
//         condition = 'AND IsRead = 1';
//         break;
//       case 'unread':
//         condition = 'AND IsRead = 0';
//         break;
//       case 'archived':
//         condition = 'AND IsArchived = 1';
//         break;
//       case 'unarchived':
//         condition = 'AND IsArchived = 0';
//         break;
//     }
//   }

//   const pool = new sql.ConnectionPool(dbConfig);
//   await pool.connect();

//   const query = `
//     SELECT * 
//     FROM dbo.Des_WorkItems 
//     WHERE idA3A2ownership = @wtUserID
//     ${condition}
//     ORDER BY CreatedAt DESC
//   `;
  
  
//   const request = pool.request();
//   request.input('wtUserID', sql.Int, wtUserID || 12);
//   const result = await request.query<WorkItem>(query);

  

//   for(const record of result.recordset){
//     const WfAssignedActivityResponse = await ReadWfAssignedActivity(record.idA3A4);

//     record.name = WfAssignedActivityResponse.name;
//     record.instructions = WfAssignedActivityResponse.instructions;
//   }
  
//   await pool.close();
//   return result.recordset;
// }

// export async function updateTask(taskId: number, action: 'read' | 'unread' | 'archive' | 'unarchive'): Promise<boolean> {
//   console.log(`Des_WorkItems.ts: updateTask çağrıldı, taskId: ${taskId}, action: ${action}`);
  
//   const dbConfig = {
//     user: config.sql.username,
//     password: config.sql.password,
//     server: config.sql.host,
//     port: parseInt(config.sql.port, 10),
//     database: 'DesignTech_Notification',
//     options: {
//       encrypt: false,
//       trustServerCertificate: true
//     }
//   };

//   const pool = new sql.ConnectionPool(dbConfig);
//   await pool.connect();

//   let query = '';
  
//   switch (action) {
//     case 'read':
//       query = `UPDATE dbo.Des_WorkItems SET IsRead = 1 WHERE idA2A2 = @taskId`;
//       break;
//     case 'unread':
//       query = `UPDATE dbo.Des_WorkItems SET IsRead = 0 WHERE idA2A2 = @taskId`;
//       break;
//     case 'archive':
//       query = `UPDATE dbo.Des_WorkItems SET IsArchived = 1 WHERE idA2A2 = @taskId`;
//       break;
//     case 'unarchive':
//       query = `UPDATE dbo.Des_WorkItems SET IsArchived = 0 WHERE idA2A2 = @taskId`;
//       break;
//   }

//   const request = pool.request();
//   request.input('taskId', sql.Int, taskId);
//   const result = await request.query(query);


  
//   await pool.close();
//   return result.rowsAffected[0] > 0;
// }

// export async function startSQLListener(mainWindow: BrowserWindow,wtUserID: number): Promise<{ success: boolean; message: string }> {
   
//   // Eğer zaten çalışıyorsa, önce durdur
//   if (isListening) {
//     console.log('SQL listener zaten çalışıyor, önce durduruluyor...');
//     await stopSQLListener();
//   }

//   try {
//     mainWindowRef = mainWindow;
    
//     const dbConfig = {
//       user: config.sql.username,
//       password: config.sql.password,
//       server: config.sql.host,
//       port: parseInt(config.sql.port, 10),
//       database: 'DesignTech_Notification',
//       options: {
//         encrypt: false,
//         trustServerCertificate: true
//       }
//     };

//     connectionPool = new sql.ConnectionPool(dbConfig);
//     await connectionPool.connect();
    
//     isListening = true;
//     console.log('SQL listener başlatıldı');

//     // Sadece Polling yöntemini başlat (Service Broker'ı şimdilik devre dışı bırak)
//     startPollingListener(wtUserID);

//     return { success: true, message: 'SQL listener başarıyla başlatıldı' };
//   } catch (error) {
//     console.error('SQL listener başlatma hatası:', error);
//     isListening = false;
//     return { success: false, message: `Listener başlatılamadı: ${error}` };
//   }
// }

// // Sadece Polling kullan - daha güvenilir
// // Des_WorkItems.ts - startPollingListener fonksiyonunu tamamen değiştirin
// // Des_WorkItems.ts - Binary mesaj + duplicate fix
// let lastNotificationId = '';

// async function startPollingListener(wtUserID: number) {
  
//   if (!connectionPool || !mainWindowRef || pollingInterval) return;

//   console.log('Service Broker listener başlatıldı');
//       const dbConfig = {
//       user: config.sql.username,
//       password: config.sql.password,
//       server: config.sql.host,
//       port: parseInt(config.sql.port, 10),
//       database: 'DesignTech_Notification',
//       options: {
//         encrypt: false,
//         trustServerCertificate: true
//       }
//     };

//   const listenForMessages = async () => {
//     while (isListening && connectionPool && mainWindowRef && !mainWindowRef.isDestroyed()) {
//       try {
//         const tempPool = new sql.ConnectionPool(dbConfig);
//         await tempPool.connect();

//         const query = `
// WAITFOR (
//     RECEIVE TOP(1)
//         conversation_handle,
//         message_type_name,
//         CAST(message_body AS NVARCHAR(MAX)) AS message_body
//     FROM dbo.TaskQueue
// ), TIMEOUT 10000
//         `;

//      const request = tempPool.request()
// const result = await request.query(query);


//         if (result.recordset.length > 0) {
//           const row = result.recordset[0];

//           const messageBody = row.message_body;
//           const conversationHandle = row.conversation_handle;
          
//           // ✅ Duplicate kontrolü
//           // const notificationId = `${conversationHandle}_${Date.now()}`;
//           const notificationId = `${conversationHandle}`;

//           if (lastNotificationId === notificationId) {
//             console.log('Duplicate notification engellendi');
//             continue;
//           }
//           lastNotificationId = notificationId;

//           if (messageBody) {
//             // ✅ Binary data'yı düzgün parse et
//             let messageString = '';
            
//             if (Buffer.isBuffer(messageBody)) {
//               // Binary buffer'ı UTF-16 olarak oku (SQL Server default)
//               messageString = messageBody.toString('utf16le');
//             } else if (messageBody instanceof Uint8Array) {
//               // Uint8Array'i string'e çevir
//               messageString = Buffer.from(messageBody).toString('utf16le');
//             } else {
//               messageString = String(messageBody);
//             }

//             // Null karakterleri temizle
//             messageString = messageString.replace(/\0/g, '');
            
//             console.log('Temizlenmiş mesaj:', messageString);

//             // ✅ Tek notification gönder
//             if (mainWindowRef && !mainWindowRef.isDestroyed()) {

              
//               //await kullanamıyorduk kldırdık
//               // result.recordset.forEach(record => {});

//               const parsedMessages = JSON.parse(messageString);
//               const filteredMessages = parsedMessages.filter(record => record.idA3A2ownership === wtUserID);
//               console.log("Filtrelenmiş sql data "+filteredMessages);
//               for(const record of parsedMessages){
//                 console.log(record.idA3A2ownership+"--------"+wtUserID)
//                 if (record.idA3A2ownership != wtUserID) {
//     // console.log(`Kullanıcıya ait olmayan görev atlandı. Beklenen: ${wtUserID}, Gelen: ${record.idA3A2ownership}`);
//     continue;
//   }
//                const WfAssignedActivityResponse = await ReadWfAssignedActivity(record.idA3A4);

// console.log("Görev verisi gönderiliyor:", {
//   ...record,
//   name: WfAssignedActivityResponse?.name,
//    subject:WfAssignedActivityResponse?.instructions
// });

                
//                   mainWindowRef.webContents.send('show-custom-notification', {
//                     title: `PTC Windchill - Yeni Görev`,
//                     message: WfAssignedActivityResponse?.instructions || 'Açıklama bulunamadı',
//                     type: 'info',
//                     source: 'service-broker',
//                     timestamp: Date.now(),
//                     id: notificationId,
                    
//                     data: [
//                       {
                        
//                         ...record,
//                         name: WfAssignedActivityResponse?.name || 'Görev',
//                         subject:WfAssignedActivityResponse?.instructions
//                       }
//                     ]
//                   });

//             }
//             }
//           }
//         }

//         await tempPool.close();
//         await new Promise(resolve => setTimeout(resolve, 500));
        
//       } catch (error) {
//         console.error('Service Broker hatası:', error);
//         await new Promise(resolve => setTimeout(resolve, 2000));
//       }
//     }
//   };

//   listenForMessages();
// }

// export async function stopSQLListener(): Promise<{ success: boolean; message: string }> {
//   console.log('SQL listener durduruluyor...');
  
//   isListening = false;
  
//   // Polling interval'ı temizle
//   if (pollingInterval) {
//     clearInterval(pollingInterval);
//     pollingInterval = null;
//   }
  
//   try {
//     if (connectionPool) {
//       await connectionPool.close();
//       connectionPool = null;
//     }
    
//     mainWindowRef = null;
//     console.log('SQL listener durduruldu');
//     return { success: true, message: 'SQL listener durduruldu' };
//   } catch (error) {
//     console.error('SQL listener durdurma hatası:', error);
//     return { success: false, message: `Listener durdurulamadı: ${error}` };
//   }
// }