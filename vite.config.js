import { defineConfig, loadEnv } from 'vite'
import { projectKey } from './scripts/project-config.js'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  base: '/IT-Support-simulation/',

  // Expose only the verified browser key.
  // Offline builds receive no credentials.
  envPrefix: [],
  define: {
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(
      projectKey(mode, loadEnv(mode, process.cwd(), 'VITE_')),
    ),
  },
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client']
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three[\\/]build[\\/]three\.core/ },
            { name: 'three-webgl', test: /three[\\/]build[\\/]three\.module/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase/ },
          ],
        },
      },
    },
  },
}))