import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', '');

  // Explicitly typed array to avoid TS inference issues
  const plugins: any[] = [react()];

  // Only use basicSsl in serve mode (local dev)
  if (command === 'serve') {
    plugins.push(basicSsl());
  }

  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
      https: command === 'serve' ? true : undefined
    },
    plugins: plugins,
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY || ''),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY || '')
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
