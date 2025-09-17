import React from "react";
import { Link } from "react-router-dom";
import Navigation from "../components/Navigation";

function HomePage() {
  return (
    <div className="homepage-container">
      {/* Header with Navigation */}
      <header className="header">
        <div className="header-content">
          <Link to="/" className="logo">
            KelpExplorer
          </Link>
          <Navigation />
        </div>
      </header>

      {/* Kelp Image Banner */}
      <section className="kelp-banner">
        <img
          src={`${
            import.meta.env.BASE_URL
          }images/20210809_Kelp-Mapping_Owen-Bay-2.jpg`}
          alt="Kelp forest mapping at Owen Bay"
          className="kelp-banner-image"
        />
      </section>

      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">Mapping BC's Kelp Forests</h1>
          <p className="hero-description">
            KelpExplorer is an interactive tool that makes kelp forest science
            accessible to everyone. Explore where kelp forests grow along
            British Columbia's coast and how they have changed over time. By
            transforming complex data into clear visuals, KelpExplorer helps
            communities, researchers, and decision-makers support the future of
            these vital marine habitats.
          </p>
        </div>
      </section>

      {/* Interactive Map Preview Section */}
      <section className="map-preview-section">
        <Link to="/map" className="map-preview-link">
          <div className="map-preview-container">
            <div className="map-preview-content">
              <h2 className="map-preview-title">Explore Our Interactive Map</h2>
              <p className="map-preview-description">
                Discover kelp forest data for the Central Coast of British
                Columbia from satellites, aircraft, and drones. See where kelp
                has been mapped, track changes across time, and explore patterns
                at multiple scales.
              </p>
              <div className="map-cta">
                <span className="cta-text">View the Map</span>
                <svg
                  className="cta-arrow"
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" />
                </svg>
              </div>
            </div>
            <div className="map-preview-visual">
              {/* <div className="map-placeholder"> */}
              <img
                src={`${import.meta.env.BASE_URL}images/map-preview.png`}
                alt="Interactive map preview"
                className="map-thumbnail"
              />
              {/* </div> */}
            </div>
          </div>
        </Link>
      </section>
    </div>
  );
}

export default HomePage;
