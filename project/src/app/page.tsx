'use client';

import { motion } from 'framer-motion';
import { LandingFooter } from '@/features/landing/components/landing-footer';
import { LandingCardGrid } from '@/features/landing/components/landing-card-grid';
import { LandingSearchBar } from '@/features/landing/components/landing-search-bar';
import { LandingTopActions } from '@/features/landing/components/landing-top-actions';
import { MyGlobalLogo } from '@/features/landing/components/my-global-logo';
import { ImportStatusBadge } from '@/features/import/components/import-status-badge';

export default function Home() {
  return (
    <main className="relative flex h-screen flex-col overflow-hidden bg-background">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 40% at 50% -10%, hsl(258 90% 66% / 0.07) 0%, transparent 70%)',
        }}
      />

      <LandingTopActions />

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center gap-10 px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          <MyGlobalLogo className="gap-3 [&>span]:text-5xl [&>svg]:h-12 [&>svg]:w-12" />
        </motion.div>

        <LandingSearchBar />
        <LandingCardGrid />
      </section>

      <LandingFooter />

      <ImportStatusBadge />
    </main>
  );
}
