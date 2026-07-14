import { useEffect } from "react";
import { useLocation, Link } from "react-router-dom";
import "./AboutPage.css";
import Navigation from "../components/Navigation";

const ExternalLinkIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 20 20"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 7.414V10a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
    <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
  </svg>
);

const CheckIcon = () => (
  <svg
    className="about-card-check"
    width="18"
    height="18"
    viewBox="0 0 20 20"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
      clipRule="evenodd"
    />
  </svg>
);

const CrossIcon = () => (
  <svg
    className="about-card-cross"
    width="18"
    height="18"
    viewBox="0 0 20 20"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
      clipRule="evenodd"
    />
  </svg>
);

const AboutPage = () => {
  const location = useLocation();

  // Scroll to section when URL changes
  useEffect(() => {
    const hash = location.hash.replace("#", "");
    if (hash) {
      const element = document.getElementById(hash);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [location.hash]);

  // Scroll-triggered reveal for sections. Skipped entirely when the page is
  // opened with a hash: the jump to the anchor can outrun the observer,
  // leaving the target section invisible.
  useEffect(() => {
    const elements = document.querySelectorAll(".about-reveal");

    if (
      window.location.hash ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      elements.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -60px 0px" }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const imageSections = [
    {
      id: "what-are-kelp-forests",
      eyebrow: "Ecology",
      title: "What are kelp forests?",
      content:
        'Surface canopy-forming kelps (Order Laminariales) are large brown algae found across Earth\'s cool, shallow, coastal waters. In British Columbia, the two main species of kelp - giant kelp (Macrocystis pyrifera) and bull kelp (Nereocystis luetkeana) - grow in dense groups, creating underwater "forests". Kelp forests are important for a variety of reasons: they create habitat for fish, invertebrates and other organisms, play an important role in coastal carbon cycling and are indicators of healthy coastal ecosystems. They are also culturally and economically important to coastal First Nations and communities.',
      imageAlt: "Kelp forest underwater scene",
      imageSrc: "images/kelpBoat.JPG",
      imageScale: 2.4,
      imagePosition: "50% 100%",
    },
    {
      id: "why-map-kelp-forests",
      eyebrow: "Why it matters",
      title: "Why do we map kelp forests?",
      content:
        "Globally, research has shown that kelp forests are facing threats from many stressors including climate change and human impacts (Smale et al., 2013; Krumhansl et al., 2016; Filbee-Dexter & Wernberg, 2018). Mapping and monitoring changes in kelp forest canopy through space and time is essential for informing kelp monitoring, conservation, management and restoration. Because kelp forests are inherently dynamic ecosystems that fluctuate naturally with seasons, storms, and oceanographic conditions, long-term data are essential for distinguishing short-term variability from more persistent, human-driven change. Spatial data on kelp distribution and extent provides a critical baseline against which future change can be measured. These data help identify where to focus conservation efforts and feed into broader marine spatial planning processes. For Indigenous and coastal communities with deep ties to these ecosystems, this information contributes to stewardship decisions grounded in both local knowledge and long-term data.\n\nOver the last several years, research interest in British Columbia's kelp forests has grown considerably, with studies documenting highly variable patterns of change across the province — from declines linked to the 2014–2016 marine heatwave and urchin overgrazing, to areas of long-term persistence identified through century-scale baselines derived from historical British Admiralty charts (Costa et al., 2020; Starko et al., 2024; Mora-Soto et al., 2024). Yet despite this growing body of work, up-to-date kelp maps remain patchy across much of the Province, meaning we still have an incomplete picture of where kelp is thriving, where it is declining, and why. KelpExplorer aims to fill this gap by providing continuous coverage maps and time series of kelp forests for British Columbia — supporting conservation prioritization, evaluation of management effectiveness, marine spatial planning, and stewardship decisions grounded in both scientific data and local knowledge.",
      imageAlt: "Kelp forest mapping visualization",
      imageSrc: "images/KelpExplorer_Triquetta_Labels.jpg",
    },
  ];

  const mappingSection = {
    id: "how-we-map-kelp-forests",
    eyebrow: "Methods",
    title: "How do we map kelp forests?",
    content:
      "On KelpExplorer you will find kelp data for British Columbia from various remote sensing data sources, including: Drone surveys, Fixed-wing aircraft surveys, and Earth observation satellite imagery. Each of these mapping technologies has tradeoffs when it comes to kelp mapping.",
    learnMoreLink: {
      text: "Learn more in the Kelp Mappers Guidebook",
      url: "https://catalogue.hakai.org/dataset/ca-cioos_c074bff6-408b-443a-bdaf-4713f0eadb95",
    },
    platforms: [
      {
        dataSource: "Satellite",
        mappingScale: "Regional + Coast-wide",
        speciesData: false,
        spatialResolution: "Coarse",
        resolutionDetail: "30 m",
        resolutionNote:
          "Not ideal for mapping fringing kelp forests close to shore",
        temporalResolution: "Regular",
        temporalNote:
          "Landsat collecting imagery since 1984 (40+ years). Imagery every 8-16 days. Clouds and tides impact detection.",
      },
      {
        dataSource: "Fixed-wing Aircraft",
        mappingScale: "Regional",
        speciesData: true,
        spatialResolution: "Very High",
        resolutionDetail: "~ 0.1 m",
        resolutionNote: "Can map individual kelp plants close to shore",
        temporalResolution: "On-demand",
        temporalNote:
          "Data collection at specific times (low tide, peak biomass). Limited time series data available.",
      },
      {
        dataSource: "Drone",
        mappingScale: "Local",
        speciesData: true,
        spatialResolution: "Very High",
        resolutionDetail: "< 0.05 m",
        resolutionNote: "Can map individual kelp plants close to shore",
        temporalResolution: "On-demand",
        temporalNote:
          "Data collection at specific times (low tide, peak biomass). Limited time series data available.",
      },
    ],
  };

  const textSections = [
    {
      id: "why-hexagons",
      eyebrow: "Data aggregation",
      title: "Why Hexagons?",
      content:
        "The kelp canopy data displayed in KelpExplorer is derived from remote sensing imagery, including satellite, drone, and airborne platforms. Rather than displaying raw pixel-level data, we aggregate kelp observations into hexagonal units following the methods of Bell et al., 2023. This aggregation reduces noise inherent in remotely sensed data—such as variability from atmospheric conditions, sun glint, and mixed pixels at kelp bed edges—and allows us to focus on meaningful regional trends rather than pixel-by-pixel fluctuations. By summarizing data at this scale, KelpExplorer provides a clearer picture of how kelp forests are changing across the coast over time.",
    },
    {
      id: "why-excluded",
      eyebrow: "Data quality",
      title: "Why Are Some Areas Excluded?",
      content:
        "Certain coastal areas are excluded from KelpExplorer because they don't meet a minimum threshold of kelp canopy based on the full time series. Specifically, hexagons are only included if they exceed a minimum amount of maximum kelp ever observed in that area. This means regions where kelp is super ephemeral or consistently sparse are excluded, as these areas don't provide reliable data for tracking meaningful trends over time. By focusing on areas with sufficient and consistent kelp presence, we ensure that the patterns and trends shown in KelpExplorer are ecologically meaningful and statistically reliable.",
    },
  ];

  const quickNav = [
    { label: "Kelp Forests", hash: imageSections[0].id },
    { label: "Why Map Kelp", hash: imageSections[1].id },
    { label: "How We Map", hash: mappingSection.id },
    { label: "Hexagons", hash: textSections[0].id },
    { label: "Excluded Areas", hash: textSections[1].id },
  ];

  return (
    <div className="about-page scrollable-container">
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

      {/* Intro */}
      <section className="about-intro">
        <h1 className="about-intro-title">About</h1>
        <p className="about-intro-description">
          KelpExplorer was created by the{" "}
          <a
            href="https://hakai.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="about-inline-link"
          >
            Hakai Institute
          </a>{" "}
          and is part of{" "}
          <a
            href="https://coastconnect.ca"
            target="_blank"
            rel="noopener noreferrer"
            className="about-inline-link"
          >
            CoastConnect
          </a>
        </p>
        <nav className="about-intro-nav" aria-label="Sections on this page">
          {quickNav.map((item) => (
            <Link key={item.hash} to={`#${item.hash}`} className="about-intro-chip">
              {item.label}
            </Link>
          ))}
        </nav>
      </section>

      <div className="home-divider" role="presentation" />

      {/* Two-column sections with images */}
      {imageSections.map((section, index) => (
        <section
          id={section.id}
          key={section.id}
          className={`about-section about-reveal${
            index % 2 === 1 ? " about-section--reverse" : ""
          }`}
        >
          <div className="about-section-text">
            <p className="about-section-eyebrow">{section.eyebrow}</p>
            <h2 className="about-section-title">{section.title}</h2>
            <p className="about-section-body">{section.content}</p>
          </div>
          <div className="about-section-media">
            <div className="about-figure-frame">
              <img
                src={`${import.meta.env.BASE_URL}${section.imageSrc}`}
                alt={section.imageAlt}
                loading="lazy"
                style={{
                  transform: section.imageScale
                    ? `scale(${section.imageScale})`
                    : undefined,
                  objectPosition: section.imagePosition ?? "center center",
                }}
              />
            </div>
          </div>
        </section>
      ))}

      {/* How we map — full-width with platform comparison cards */}
      <section
        id={mappingSection.id}
        className="about-mapping about-reveal"
      >
        <p className="about-section-eyebrow">{mappingSection.eyebrow}</p>
        <h2 className="about-section-title">{mappingSection.title}</h2>
        <p className="about-section-body">{mappingSection.content}</p>
        <p className="about-section-body">
          <a
            href={mappingSection.learnMoreLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="about-section-link"
          >
            {mappingSection.learnMoreLink.text}
            <ExternalLinkIcon />
          </a>
        </p>

        <div className="about-platform-cards">
          {mappingSection.platforms.map((platform) => (
            <div className="about-platform-card" key={platform.dataSource}>
              <p className="about-platform-card-name">{platform.dataSource}</p>

              <div className="about-platform-card-row">
                <p className="about-platform-card-label">Mapping Scale</p>
                <p className="about-platform-card-value">
                  {platform.mappingScale}
                </p>
              </div>

              <div className="about-platform-card-row">
                <p className="about-platform-card-label">Species Data</p>
                <p className="about-platform-card-value about-platform-card-value--icon">
                  {platform.speciesData ? <CheckIcon /> : <CrossIcon />}
                  {platform.speciesData ? "Yes" : "No"}
                </p>
              </div>

              <div className="about-platform-card-row">
                <p className="about-platform-card-label">Spatial Resolution</p>
                <p className="about-platform-card-value">
                  {platform.spatialResolution} · {platform.resolutionDetail}
                </p>
                <p className="about-platform-card-note">
                  {platform.resolutionNote}
                </p>
              </div>

              <div className="about-platform-card-row">
                <p className="about-platform-card-label">
                  Temporal Resolution
                </p>
                <p className="about-platform-card-value">
                  {platform.temporalResolution}
                </p>
                <p className="about-platform-card-note">
                  {platform.temporalNote}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Centered text-only sections */}
      {textSections.map((section) => (
        <section
          id={section.id}
          key={section.id}
          className="about-text-section about-reveal"
        >
          <p className="about-section-eyebrow">{section.eyebrow}</p>
          <h2 className="about-section-title">{section.title}</h2>
          <p className="about-section-body">{section.content}</p>
        </section>
      ))}
    </div>
  );
};

export default AboutPage;
