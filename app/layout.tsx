import type { Metadata, Viewport } from 'next';
import { Noto_Sans, Noto_Sans_Thai, Noto_Sans_SC, Noto_Sans_JP, Noto_Sans_KR } from 'next/font/google';
import 'leaflet/dist/leaflet.css';
import './globals.css';

// Consistent Noto typography; CJK subsets load on demand.
const latin = Noto_Sans({ subsets: ['latin'], weight: ['400','500','600'], display: 'swap', variable: '--font-latin' });
const thai = Noto_Sans_Thai({ subsets: ['thai'], weight: ['400','500','600'], display: 'swap', variable: '--font-thai' });
const chinese = Noto_Sans_SC({ weight: ['400','500','600'], display: 'swap', preload: false, variable: '--font-zh' });
const japanese = Noto_Sans_JP({ weight: ['400','500','600'], display: 'swap', preload: false, variable: '--font-ja' });
const korean = Noto_Sans_KR({ weight: ['400','500','600'], display: 'swap', preload: false, variable: '--font-ko' });

export const metadata: Metadata = {
  title: "BELLYDONTBULLY",
  description: 'แผนที่แมวเจ้าถิ่น กวนหน่อย แต่น่าจำ — a cat spotting community',
  applicationName: "BELLYDONTBULLY",
  // เพิ่มลงหน้าจอหลักบน iPhone แล้วเปิดเต็มจอเหมือนแอป (ไอคอนมาจาก app/apple-icon.png, manifest จาก app/manifest.ts)
  icons: { icon: '/brand/belly-icon.svg', apple: '/brand/belly-icon.svg' },
  appleWebApp: { capable: true, title: 'bellydontbully', statusBarStyle: 'default' },
};

// viewport-fit=cover ทำให้ env(safe-area-inset-*) ที่ใช้ใน page.tsx ทำงานบน iPhone
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F2F2EE',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={[latin.variable,thai.variable,chinese.variable,japanese.variable,korean.variable].join(' ')} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
