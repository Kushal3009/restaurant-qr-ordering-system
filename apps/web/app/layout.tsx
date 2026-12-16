import '@fontsource-variable/manrope';
import './style.css';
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
