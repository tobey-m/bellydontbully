import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'bellydontbully',
    short_name: 'bellydontbully',
    description: 'same cats. stranger humans. — a cat spotting community',
    id: '/',
    start_url: '/',
    scope: '/',
    orientation: 'portrait-primary',
    display: 'standalone',
    background_color: '#F2F2EE',
    theme_color: '#F2F2EE',
    lang: 'th',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/brand/belly-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
