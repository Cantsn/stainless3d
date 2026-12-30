import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { installApi } from './server.js'
export default defineConfig({
  base: './',
  optimizeDeps: { include: ['jspdf', '@tarikjabiri/dxf', 'fflate', 'three/addons/exporters/STLExporter.js'] },
  plugins: [react(), { name: 'forma-dwg', configureServer: installApi, configurePreviewServer: installApi }],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules\/three\// },
            { name: 'react', test: /node_modules\/(react|react-dom)\// },
          ],
        },
      },
    },
  },
})
