import type { Metadata } from 'next';
import {
  Playfair_Display,
  Plus_Jakarta_Sans,
  Noto_Serif_SC,
  JetBrains_Mono,
} from 'next/font/google';
import './globals.css';

const playfair = Playfair_Display({
  subsets: ['latin', 'vietnamese'],
  weight: ['600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const notoSerifSC = Noto_Serif_SC({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-hanzi',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Kỳ Đài — Cờ Tướng',
  description:
    'Trò chơi Cờ Tướng (Xiangqi) đấu với Máy AI 3 cấp độ Dễ - Thường - Khó, tích hợp bộ kiểm lỗi luật cờ chi tiết theo thời gian thực.',
  openGraph: {
    title: 'Kỳ Đài — Cờ Tướng AI',
    description:
      'Trò chơi Cờ Tướng (Xiangqi) đấu với Máy AI 3 cấp độ Dễ - Thường - Khó, tích hợp bộ kiểm lỗi luật cờ chi tiết.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kỳ Đài — Cờ Tướng AI',
    description:
      'Trò chơi Cờ Tướng (Xiangqi) đấu với Máy AI 3 cấp độ Dễ - Thường - Khó, tích hợp bộ kiểm lỗi luật cờ chi tiết.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      className={`${playfair.variable} ${jakarta.variable} ${notoSerifSC.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#1a0d08] text-[#f6e7c8] font-sans antialiased selection:bg-[#B91C1C]/30 selection:text-[#F5EFE6]"
      >
        {children}
      </body>
    </html>
  );
}
