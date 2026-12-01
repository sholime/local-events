// Root layout: language, translations and the header shared by every page.
import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { ServiceWorker } from '@/components/service-worker';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app');
  return {
    title: t('name'),
    description: t('description'),
    appleWebApp: { capable: true, title: t('name'), statusBarStyle: 'default' },
    icons: { apple: '/icons/apple-touch-icon.png' },
  };
}

export const viewport: Viewport = { themeColor: '#b4442c', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider>
          <Header />
          <main className="container">{children}</main>
          <Footer />
          <ServiceWorker />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
