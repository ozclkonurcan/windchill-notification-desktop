import * as path from 'path';
import { app } from 'electron';
import { fileURLToPath } from 'node:url'

export const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']

export const getConfigPath = () => {
  // Development detection - daha güvenilir yöntem
  const isDevelopment = process.env.NODE_ENV === 'development' || 
                       !app.isPackaged || 
                       VITE_DEV_SERVER_URL

  console.log('Environment check:', {
    NODE_ENV: process.env.NODE_ENV,
    isPackaged: app.isPackaged,
    VITE_DEV_SERVER_URL: !!VITE_DEV_SERVER_URL,
    isDevelopment
  })

  if (isDevelopment) {
    // Development modunda proje içinde
    const projectRoot = path.join(__dirname, '..', '..')
    const devPath = path.join(projectRoot, 'designtect-ptc-notification-app/src', 'lib', 'ptc_config.json')
    console.log('Development config path:', devPath)
    return devPath
  } else {
    // Production modunda kullanıcının home dizininde
    const userDataPath = app.getPath('userData')
    const prodPath = path.join(userDataPath, 'ptc_config.json')
    console.log('Production config path:', prodPath)
    return prodPath
  }
}



//#region Eski kodun yedeği main.ts dosyasında
// // Mevcut getConfigPath fonksiyonunu değiştirin
// // Mevcut getConfigPath fonksiyonunu tamamen değiştirin
// const getConfigPath = () => {
//   // Development detection - daha güvenilir yöntem
//   const isDevelopment = process.env.NODE_ENV === 'development' || 
//                        !app.isPackaged || 
//                        VITE_DEV_SERVER_URL

//   console.log('Environment check:', {
//     NODE_ENV: process.env.NODE_ENV,
//     isPackaged: app.isPackaged,
//     VITE_DEV_SERVER_URL: !!VITE_DEV_SERVER_URL,
//     isDevelopment
//   })

//   if (isDevelopment) {
//     // Development modunda proje içinde
//     const projectRoot = path.join(__dirname, '..', '..')
//     const devPath = path.join(projectRoot, 'designtect-ptc-notification-app/src', 'lib', 'ptc_config.json')
//     console.log('Development config path:', devPath)
//     return devPath
//   } else {
//     // Production modunda kullanıcının home dizininde
//     const userDataPath = app.getPath('userData')
//     const prodPath = path.join(userDataPath, 'ptc_config.json')
//     console.log('Production config path:', prodPath)
//     return prodPath
//   }
// }


// const getConfigPath = () => {
//   // Proje root klasörünü al
//   const projectRoot = path.join(__dirname, '..', '..')
//   return path.join(projectRoot, 'designtect-ptc-notification-app/src', 'lib', 'ptc_config.json')
// }
//Eski Konfigürasyon dosyası yolu
// const getConfigPath = () => {
//   const userDataPath = app.getPath('userData')
//   return path.join(userDataPath, 'ptc_config.json')
// }

//#endregion Eski kodun yedeği main.ts dosyasında