import type { Metadata, Viewport } from 'next';
import { Inter, Inter_Tight } from 'next/font/google';
import { StoreProvider } from '@/lib/store';
import { UIProvider } from '@/components/ui';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const interTight = Inter_Tight({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-tight' });

export const metadata: Metadata = {
  title: 'Money Planner',
  description: 'See what is safe to spend until payday, plan budgets, bills, goals and debts.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${interTight.variable}`}>
      <body>
        <StoreProvider>
          <UIProvider>{children}</UIProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
