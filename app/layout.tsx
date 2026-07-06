import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'FluidYT - Premium YouTube Downloader',
  description: 'Download YouTube videos in 4K or MP3 with a fluid, modern interface.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
