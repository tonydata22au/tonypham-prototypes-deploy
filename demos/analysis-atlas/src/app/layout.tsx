import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Analysis Atlas', description: 'Find the right data analysis method.' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
