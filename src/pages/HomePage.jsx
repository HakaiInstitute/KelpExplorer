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
          <Link to="/map" className="kelp-hero-cta">
            Explore the Map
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
          </Link>
        </div>
      </section>

      {/* Content break */}
      <div className="home-divider" role="presentation" />

      {/* Why kelp forests matter */}
      <section className="home-section">
        <div className="home-section-text">
          <p className="home-section-eyebrow">Vital ecosystems</p>
          <h2 className="home-section-title">Why kelp forests matter</h2>
          <p className="home-section-body">
            Giant kelp and bull kelp grow in dense groups along the British Columbia coast,
            creating underwater forests. These forests provide habitat for fish, invertebrates,
            and countless other organisms, play an important role in coastal carbon cycling,
            and are indicators of healthy coastal ecosystems. They are also culturally and
            economically important to coastal First Nations and communities.
          </p>
          <Link to="/about#what-are-kelp-forests" className="home-learn-more">
            What are kelp forests?
            <svg
              className="cta-arrow"
              width="16"
              height="16"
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
          </Link>
        </div>
        <img
          src={`${import.meta.env.BASE_URL}images/kelpBoat.JPG`}
          alt="Researchers surveying a kelp forest from a small boat"
          className="home-section-image"
          loading="lazy"
        />
      </section>

      {/* Why we built KelpExplorer */}
      <section className="home-section home-section--reverse">
        <div className="home-section-text">
          <p className="home-section-eyebrow">Filling the gap</p>
          <h2 className="home-section-title">Why we built KelpExplorer</h2>
          <p className="home-section-body">
            Kelp forests worldwide face growing pressure from climate change and human impacts,
            yet up-to-date kelp maps remain patchy across much of British Columbia. Because kelp
            fluctuates naturally with seasons, storms, and ocean conditions, long-term data are
            essential for telling short-term variability apart from persistent change.
            KelpExplorer brings together decades of satellite, aircraft, and drone observations
            into one continuous atlas — supporting conservation, management, and stewardship
            decisions grounded in both scientific data and local knowledge.
          </p>
          <Link to="/about#why-map-kelp-forests" className="home-learn-more">
            Why do we map kelp forests?
            <svg
              className="cta-arrow"
              width="16"
              height="16"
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
          </Link>
        </div>
        <img
          src={`${import.meta.env.BASE_URL}images/KelpExplorer_Triquetta_Labels.jpg`}
          alt="Comparison of kelp mapping data from satellite, aircraft, and drone platforms"
          className="home-section-image"
          loading="lazy"
        />
      </section>

      {/* Indigenous Stewardship */}
      <section className="home-section">
        <div className="home-section-text">
          <p className="home-section-eyebrow">People &amp; place</p>
          <h2 className="home-section-title">Indigenous Stewardship</h2>
          <p className="home-section-body">
            Kelp forests grow in territories where First Nations have been stewards of these
            important ecosystems for millennia. We built KelpExplorer to contribute to
            collaborative efforts that honor diverse ways of knowing and sustain thriving kelp
            forests for generations to come. If your work involves kelp in a specific
            territory, we encourage you to engage respectfully with local Nations — their
            knowledge, values, and decision-making are essential to meaningful and equitable
            stewardship.
          </p>
        </div>
        <img
          src={`${import.meta.env.BASE_URL}images/kelpSoup.JPG`}
          alt="Bull kelp fronds floating on dark coastal water"
          className="home-section-image"
          loading="lazy"
        />
      </section>

      {/* Closing CTA */}
      <section className="home-final-cta">
        <h2 className="home-section-title">Ready to dive in?</h2>
        <p className="home-section-body">
          Jump into the atlas, or learn more about the data behind it.
        </p>
        <Link to="/map" className="kelp-hero-cta">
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
        </Link>
        <div className="home-final-cta-links">
          <Link to="/data">Download the Data</Link>
          <Link to="/about">About the Project</Link>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
