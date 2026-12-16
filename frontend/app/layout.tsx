import '@fontsource-variable/manrope';
import '@/styles/base.css';
import '@/styles/access.css';
export const metadata = {
  title: 'Saffron · Restaurant staff',
  description: 'Orders, kitchen and table service',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
