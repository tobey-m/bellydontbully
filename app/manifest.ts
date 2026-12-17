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
    icons: [{ src: '/brand/belly-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
