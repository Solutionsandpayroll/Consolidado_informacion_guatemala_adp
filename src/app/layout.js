import "./globals.css";

export const metadata = {
  title: "Aplicación | Solutions & Payroll",
  description: "Información de empleados aguinaldo - Solutions & Payroll",
  icons: {
    icon: "/Logo syp.png",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
