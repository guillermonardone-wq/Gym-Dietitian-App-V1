interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="min-h-screen bg-light-bg">
      <nav className="bg-white shadow-md">
        <div className="container-max py-4">
          <h2 className="font-heading font-bold text-lg text-dark-text">
            The Gym Dietitian
          </h2>
        </div>
      </nav>
      <main className="container-max py-8">{children}</main>
    </div>
  );
}
