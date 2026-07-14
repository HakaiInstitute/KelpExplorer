import React, { useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import Navigation from "../components/Navigation";
import { getParallaxValues } from "../utils/parallax";

function HomePage() {
  const containerRef = useRef(null);
  const imageRef = useRef(null);
  const overlayRef = useRef(null);
  const textRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId = null;

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const { imageTranslateY, textTranslateY } =
          getParallaxValues(container.scrollTop);

        if (imageRef.current) {
          imageRef.current.style.transform = `translateY(${imageTranslateY}px)`;
        }
        if (textRef.current) {
          textRef.current.style.transform = `translateY(${textTranslateY}px)`;
        }
      });
    };

    container.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      container.removeEventListener("scroll", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div ref={containerRef} className="homepage-container scrollable-container">
      {/* Header with Navigation */}
      <header className="header">
        <div className="header-content">
          <Link to="/" className="logo">
            KelpExplorer
          </Link>
          <Navigation />
          <a href="https://hakai.org" className="hakai-logo-link" target="_blank" rel="noopener noreferrer">
            <img src={`${import.meta.env.BASE_URL}images/hakai-institute-logo-on-red-no-tagline.svg`} alt="Hakai Institute" />
          </a>
        </div>
      </header>

      {/* Parallax Hero */}
      <section className="kelp-hero">
        <img
          ref={imageRef}
          src={`${import.meta.env.BASE_URL}images/20210809_Kelp-Mapping_Owen-Bay-2.jpg`}
          alt="Kelp forest mapping at Owen Bay"
          className="kelp-hero-image"
        />
        <div ref={overlayRef} className="kelp-hero-overlay" />
        <div ref={textRef} className="kelp-hero-text">
          <p className="kelp-hero-eyebrow">A living atlas of the British Columbia coast</p>
          <h1 className="kelp-hero-title">
            Mapping Kelp Forests in BC
          </h1>
          <p className="kelp-hero-description">
            KelpExplorer invites you to discover where and how kelp forests grow along the
            British Columbia coast, bringing together multiple data sources to explore these
            vital marine ecosystems.
          </p>
        </div>
      </section>

      {/* Stats band */}
      <section className="home-stats" aria-label="Project at a glance">
        <div className="home-stat">
          <span className="home-stat-value">{new Date().getFullYear() - 1985}</span>
          <span className="home-stat-text">
            <strong>years of change</strong>
            observed from 1985 to today
          </span>
        </div>
        <div className="home-stat">
          <span className="home-stat-value">4</span>
          <span className="home-stat-text">
            <strong>sensing platforms</strong>
            Landsat, Planet, aircraft &amp; drones
          </span>
        </div>
        <div className="home-stat">
          <span className="home-stat-value">2</span>
          <span className="home-stat-text">
            <strong>canopy kelp species</strong>
            giant kelp &amp; bull kelp
          </span>
        </div>
      </section>

      {/* Diptych: Indigenous Stewardship + Map portal, equal prominence */}
      <div className="home-portals">
        <section className="home-portal">
          <img
            src={`${import.meta.env.BASE_URL}images/kelpSoup.JPG`}
            alt="Bull kelp fronds floating on dark coastal water"
            className="home-portal-bg"
          />
          <div className="home-portal-scrim home-portal-scrim-stewardship" />
          <div className="home-portal-content">
            <p className="home-portal-eyebrow">People &amp; place</p>
            <h2 className="home-portal-title">Indigenous Stewardship</h2>
            <p className="home-portal-body">
              Kelp forests grow in territories where First Nations have been stewards of these
              important ecosystems for millennia. We built KelpExplorer to contribute to
              collaborative efforts that honor diverse ways of knowing and sustain thriving kelp
              forests for generations to come. If your work involves kelp in a specific
              territory, we encourage you to engage respectfully with local Nations — their
              knowledge, values, and decision-making are essential to meaningful and equitable
              stewardship.
            </p>
          </div>
        </section>

        <Link to="/map" className="home-portal home-portal-link">
          <img
            src={`${import.meta.env.BASE_URL}images/map-preview.png`}
            alt=""
            className="home-portal-bg"
          />
          <div className="home-portal-scrim home-portal-scrim-map" />
          <div className="home-portal-content">
            <p className="home-portal-eyebrow">The interactive atlas</p>
            <h2 className="home-portal-title">Explore the Map</h2>
            <p className="home-portal-body">
              Kelp forest data derived from satellites, aircraft, and drones. See where kelp
              has been mapped, track changes across time, and explore patterns at multiple
              scales.
            </p>
            <span className="home-portal-cta">
              View the Map
              <svg
                className="cta-arrow"
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0
                    01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0
                    010-1.414z"
                />
              </svg>
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}

export default HomePage;
