import type { BrandConfig } from './brand.ts';

export default {
  name: 'MiMynd',
  wordmark: `<span style="font-family:Display;font-weight:800;color:#c3de6e">Mi</span><span style="font-family:Display;font-weight:800">Mynd</span>`,
  wordmarkSize: 150,
  line: 'Seven minutes a day.',
  background: '#121810',
  primary: '#c3de6e',
  secondary: '#e6c27e',
  icon: 'public/icon-512.png',
  bodyFont: 'Body',
  fonts: [
    { family: 'Display', file: 'scripts/brand/fonts/nunito-sans-800-normal.woff', weight: 800 },
    { family: 'Body', file: 'scripts/brand/fonts/nunito-sans-600-normal.woff', weight: 600 },
  ],
  output: 'public/og-image.jpg',
} satisfies BrandConfig;
