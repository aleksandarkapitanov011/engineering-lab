import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.engineeringlab.app',
  appName: 'Mechanical Design',
  webDir: 'dist',
  backgroundColor: '#131518',
  android: {
    allowMixedContent: false,
  },
};

export default config;
