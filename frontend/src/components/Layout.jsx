import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import '../styles/layout.css';

export default function Layout() {
  const { pathname } = useLocation();

  // Start every page at the top when navigating
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="shell-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
