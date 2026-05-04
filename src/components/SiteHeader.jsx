import { Link as RouterLink } from "react-router-dom";
import Navigation from "./Navigation";

const KelpMark = () => (
  <svg viewBox="0 0 28 28" fill="none">
    <circle cx="14" cy="14" r="13" stroke="currentColor" />
    <path
      d="M10 22.5 C 10.5 21, 12 20.5, 13.5 21 M14 22.7 L14 21 M18 22.5 C 17.5 21, 16 20.5, 14.5 21 M11.6 22.6 C 12 21.6, 12.6 21.3, 13.2 21.3 M16.4 22.6 C 16 21.6, 15.4 21.3, 14.8 21.3"
      stroke="currentColor"
      strokeWidth="0.85"
      strokeLinecap="round"
    />
    <path d="M14 21 C 13.2 16, 14.6 11, 14 5.5" stroke="currentColor" strokeLinecap="round" />
    <path
      d="M14 8.5 C 10.5 8, 8 6, 6.5 3.5 C 8.5 4.5, 11.5 6, 14 7.5"
      stroke="currentColor"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <path
      d="M14 13.5 C 17.5 13, 20 11, 21.5 8.5 C 20.5 11.5, 18 13.5, 14 14.5"
      stroke="currentColor"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <circle cx="14" cy="8" r="1.1" fill="currentColor" />
  </svg>
);

const SiteHeader = ({ className = "header" }) => (
  <header className={className}>
    <div className="site-header-inner">
      <RouterLink to="/" className="site-brand">
        <span className="site-brand-mark">
          <KelpMark />
        </span>
        <span className="site-brand-word">
          Kelp<em>Explorer</em>
        </span>
      </RouterLink>
      <Navigation />
      <div className="site-nav-meta">v. 2.1 · May 2026</div>
    </div>
  </header>
);

export default SiteHeader;
