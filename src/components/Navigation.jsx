import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

import { CONTACT_PATH } from '../utils/contact';

function Navigation() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();

  // Close the menu on route change. Adjusting state during render (rather than
  // in an effect) lets React re-render before painting, so the open menu never
  // flashes on the new page.
  const [renderedPath, setRenderedPath] = useState(location.pathname);
  if (location.pathname !== renderedPath) {
    setRenderedPath(location.pathname);
    setOpen(false);
  }

  // Close menu on an outside click or tap
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [open]);

  const links = [
    { to: '/', label: 'Home' },
    { to: '/map', label: 'Map' },
    { to: '/data', label: 'Data' },
    { to: '/about', label: 'About' },
  ];

  return (
    <div ref={menuRef} className="nav-wrapper">
      {/* Desktop nav */}
      <nav className="navigation">
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            {label}
          </NavLink>
        ))}
        {/* Plain Link, not a NavLink — the About tab already owns the active
            state for this route, so a second lit pill would just be noise */}
        <Link to={CONTACT_PATH} className="nav-link">
          Contact
        </Link>
      </nav>

      {/* Hamburger button — visible only on narrow screens */}
      <button
        className="hamburger"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`hamburger-icon ${open ? 'open' : ''}`} />
      </button>

      {/* Mobile dropdown */}
      {open && (
        <nav className="mobile-nav">
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setOpen(false)}
            >
              {label}
            </NavLink>
          ))}
          <Link to={CONTACT_PATH} className="nav-link" onClick={() => setOpen(false)}>
            Contact
          </Link>
        </nav>
      )}
    </div>
  );
}

export default Navigation;
