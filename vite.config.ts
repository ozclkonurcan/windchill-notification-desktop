// import { defineConfig } from 'vite'
// import path from 'node:path'
// import electron from 'vite-plugin-electron/simple'
// import react from '@vitejs/plugin-react'
// import tsConfigPaths from 'vite-tsconfig-paths'
// import tailwindcss from '@tailwindcss/vite'

// export default defineConfig({
//   plugins: [
//     react({
//       // React Fast Refresh optimizasyonu
//       // fastRefresh: true,
//       babel: {
//         compact: false
//       }
//     }),
//     tailwindcss(),
//     tsConfigPaths(),
//     electron({
//       main: {
//         entry: 'electron/main.ts',
//         vite: {
//           build: {
//             outDir: 'dist-electron',
//             sourcemap: false, // Sourcemap'i kapat
//             minify: false, // Dev için minify'ı kapat
//             rollupOptions: {
//               external: [
//                 'electron',
//                 'ldapjs',
//                 'mssql', 
//                 'node-fetch'
//               ],
//             },
//           },
//         },
//       },
//       preload: {
//         input: path.join(__dirname, 'electron/preload.ts'),
//         vite: {
//           build: {
//             outDir: 'dist-electron',
//             sourcemap: false,
//             minify: false,
//             rollupOptions: {
//               external: ['electron'],
//               output: {
//                 entryFileNames: 'preload.cjs',
//                 format: 'cjs',
//               },
//             },
//           },
//         },
//       },
//       renderer: process.env.NODE_ENV === 'test' ? undefined : {},
//     }),
//   ],
//   resolve: {
//     alias: {
//       '@': path.resolve(__dirname, './src'),
//     },
//   },
//   base: './',
  
//   // Geliştirme sunucusu optimizasyonları
//   server: {
//     port: 3000,
//     strictPort: true,
//     host: true, // Tüm network interface'lerde dinle
//     hmr: {
//       port: 3001 // HMR için ayrı port
//     },
//     // Dosya izleme optimizasyonu
//     watch: {
//       usePolling: false,
//       interval: 100
//     }
//   },

//   // Build optimizasyonları
//   build: {
//     outDir: 'dist',
//     assetsDir: 'assets',
//     emptyOutDir: true,
//     sourcemap: false, // Production'da da sourcemap'i kapat
//     minify: 'esbuild', // Daha hızlı minification
//     target: 'esnext',
//     rollupOptions: {
//       output: {
//         manualChunks: {
//           vendor: ['react', 'react-dom'],
//           utils: ['@tailwindcss/vite']
//         }
//       }
//     }
//   },

//   // Dependency optimizasyonu
//   optimizeDeps: {
//     include: [
//       'react', 
//       'react-dom', 
//       'react/jsx-runtime'
//     ],
//     exclude: [
//       'electron',
//       'ldapjs',
//       'mssql',
//       'node-fetch'
//     ],
//     force: true // Cache'i zorla yenile
//   },

//   // ESBuild optimizasyonu
//   esbuild: {
//     target: 'esnext',
//     logOverride: {
//       'this-is-undefined-in-esm': 'silent'
//     }
//   }
// })

import { defineConfig } from 'vite'
import path from 'node:path'
import electron from 'vite-plugin-electron/simple'
import react from '@vitejs/plugin-react'
import tsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    tsConfigPaths(),
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: {
          build: {
            outDir: 'dist-electron',
            rollupOptions: {
              external: [
                'electron',
                'ldapjs',
                'mssql', 
                'node-fetch'
              ],
            },
          },
        },
      },
      preload: {
        input: path.join(__dirname, 'electron/preload.ts'),
        vite: {
          build: {
            outDir: 'dist-electron',
            rollupOptions: {
              external: ['electron'],
              output: {
                entryFileNames: 'preload.cjs',
                format: 'cjs',
              },
            },
          },
        },
      },
      renderer: process.env.NODE_ENV === 'test' ? undefined : {},
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,
  },
  server: {
    port: 3000,
    strictPort: true,
  },
})

// import { defineConfig } from 'vite'
// import path from 'node:path'
// import electron from 'vite-plugin-electron/simple'
// import react from '@vitejs/plugin-react'
// import tsConfigPaths from 'vite-tsconfig-paths'
// import tailwindcss from '@tailwindcss/vite'

// // https://vitejs.dev/config/
// export default defineConfig({
//   plugins: [
//     react(),
//     tailwindcss(),
//     tsConfigPaths(),
//     electron({
//       main: {
//         entry: 'electron/main.ts',
//         vite: {
//           build: {
//             outDir: 'dist-electron',
//             rollupOptions: {
//               external: ['electron'],
//             },
//           },
//         },
//       },
//       preload: {
//         input: path.join(__dirname, 'electron/preload.ts'),
//         vite: {
//           build: {
//             outDir: 'dist-electron',
//             rollupOptions: {
//               external: ['electron'],
//               output: {
//                 // ✅ CommonJS format ve .js uzantısı
//                 entryFileNames: 'preload.cjs',
//                 format: 'cjs',
//               },
//             },
//           },
//         },
//       },
//       renderer: process.env.NODE_ENV === 'test' ? undefined : {},
//     }),
//   ],
//   // Vite ana yapılandırmasında alias'ı tanımlayın
//   resolve: {
//     alias: {
//       '@': path.resolve(__dirname, './src'),
//     },
//   },
//   // Base configuration
//   base: './',
//   // Build configuration
//   build: {
//     outDir: 'dist',
//     assetsDir: 'assets',
//     emptyOutDir: true,
//   },
//   // Server configuration (development)
//   server: {
//     port: 3000,
//     strictPort: true,
//   },
// })

// import { defineConfig } from 'vite'
// import path from 'node:path'
// import electron from 'vite-plugin-electron/simple'
// import react from '@vitejs/plugin-react'
// import tsConfigPaths from 'vite-tsconfig-paths'
// import tailwindcss from '@tailwindcss/vite'

// // https://vitejs.dev/config/
// export default defineConfig({
//   plugins: [
//     react(),
//     tailwindcss(),
//     tsConfigPaths(),
//     electron({
//       main: {
//         // Shortcut of `build.lib.entry`.
//         entry: 'electron/main.ts',
//       },
//       preload: {
//         // Shortcut of `build.rollupOptions.input`.
//         // Preload scripts may contain Web assets, so use the `build.rollupOptions.input` instead `build.lib.entry`.
//         input: path.join(__dirname, 'electron/preload.ts'),
//       },
//       // Ployfill the Electron and Node.js API for Renderer process.
//       // If you want use Node.js in Renderer process, the `nodeIntegration` needs to be enabled in the Main process.
//       // See 👉 https://github.com/electron-vite/vite-plugin-electron-renderer
//       renderer: process.env.NODE_ENV === 'test'
//         // https://github.com/electron-vite/vite-plugin-electron-renderer/issues/78#issuecomment-2053600808
//         ? undefined
//         : {},
//     }),
//   ],
// })
