import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'EduMaster | School & College Management', description: 'Bilingual School & College Management SaaS', icons: { icon: '/edumaster-mark.svg', shortcut: '/edumaster-mark.svg', apple: '/edumaster-mark.svg' } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
