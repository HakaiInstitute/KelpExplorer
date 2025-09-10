import React from "react";
import { Link } from "react-router-dom";
import Navigation from "../components/Navigation";

function AboutPage() {
  return (
    <div className="about-container">
      {/* Header with Navigation */}
      <header className="header">
        <div className="header-content">
          <Link to="/" className="logo">
            KelpExplorer
          </Link>
          <Navigation />
        </div>
      </header>

      {/* About Content */}
      <section className="about-section">
        <div className="about-content">
          <h1 className="about-title">About KelpExplorer</h1>
          <p className="about-description">
            More information about the KelpExplorer project coming soon...
          </p>
        </div>
      </section>
    </div>
  );
}

export default AboutPage;
