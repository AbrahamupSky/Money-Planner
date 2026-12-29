import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, Inter } from 'next/font/google';
import { StoreProvider } from '@/lib/store';
import { UIProvider } from '@/components/ui';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
// Figures are set in a mono, like the columns of a passbook.
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: 'Money Planner',
  description: 'See what is safe to spend until payday, plan budgets, bills, goals and debts.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${plexMono.variable}`}>
      <body>
        <StoreProvider>
          <UIProvider>{children}</UIProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
