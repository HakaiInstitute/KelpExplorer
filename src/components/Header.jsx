import { Link } from 'react-router-dom';

import Navigation from './Navigation';

function Header() {
  return (
    <header className="header">
      <div className="header-content">
        <Link to="/" className="logo">
          KelpExplorer
        </Link>
        <Navigation />
        <a
          href="https://hakai.org"
          className="hakai-logo-link"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            src={`${import.meta.env.BASE_URL}images/hakai-institute-logo-on-red-no-tagline.svg`}
            alt="Hakai Institute"
          />
        </a>
      </div>
    </header>
  );
}

export default Header;
