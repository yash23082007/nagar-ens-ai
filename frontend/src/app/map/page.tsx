'use client';

import dynamic from 'next/dynamic';

const MapPageClient = dynamic(() => import('./MapPageClient'), {
  ssr: false,
  loading: () => (
    <div className="p-8 text-center text-textMuted" role="status">
      Loading city map...
    </div>
  ),
});

export default MapPageClient;
