import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kaizen.fitness',
  appName: 'Kaizen',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
