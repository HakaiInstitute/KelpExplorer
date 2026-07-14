import { useEffect } from "react";
import { useLocation, Link as RouterLink } from "react-router-dom";
import "./DataPage.css";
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

const DataPage = () => {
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
    const elements = document.querySelectorAll(".data-reveal");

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

  const headerSection = {
    title: "Data Products",
    content: "KelpExplorer provides access to three distinct kelp canopy datasets derived from different remote sensing platforms. Each dataset offers unique advantages in spatial resolution, temporal coverage, and geographic extent.",
  };

  const trendAnalysisSection = {
    id: "trend-analysis",
    title: "Trend Analysis Methodology",
    content: `Temporal trends in kelp canopy area are calculated using ordinary least squares (OLS) linear regression. For each selected area (hexagon, region, or survey site), the regression fits a line through annual kelp area measurements to estimate the rate of change over time.`,
    stats: [
      {
        label: "Slope (m²/yr)",
        description: "The estimated annual change in kelp canopy area. Positive values indicate increasing kelp coverage; negative values indicate decline.",
      },
      {
        label: "R²",
        description: "The coefficient of determination, representing the proportion of variance in kelp area explained by the linear trend. Values closer to 1 indicate a stronger linear relationship.",
      },
      {
        label: "p-value",
        description: "Statistical significance of the trend. Trends are only displayed when p < 0.05, indicating less than 5% probability that the observed trend occurred by chance.",
      },
    ],
    considerations: [
      "Trends are calculated using only years with valid data; years with insufficient satellite coverage are excluded from the regression.",
      "A minimum of five years of data is required to display a trend line.",
      "Trends reflect long-term patterns and may not capture short-term variability or non-linear changes in kelp populations.",
      "For drone and ACO data, separate trend lines are calculated for each kelp species where sufficient data exists.",
    ],
  };

  const datasetSections = [
    {
      id: "landsat-kelp-data",
      title: "Landsat-Derived Kelp Data",
      eyebrow: "Satellite · 30 m",
      metadata: [
        { label: "Resolution", value: "Moderate (30-meter pixels)" },
        { label: "Coverage", value: "Central and North Coast (Coastwide coming soon)" },
        { label: "Temporal Range", value: "Annual (1985–2023)" },
        { label: "Representation", value: "Raster of kelp detections as percentage of satellite passes" },
        { label: "Data Type", value: "Tiff files (available upon request)" },
      ],
      description: "Landsat provides the longest continuous satellite record of kelp canopy extent. These datasets enable analysis of long-term trends, seasonal patterns, and responses to climatic events across entire coastlines.",
      bestFor: [
        "Long-term trend analysis",
        "Coastwide kelp monitoring",
        "Climate impact studies",
        "Seasonal and interannual variability",
      ],
      limitations: "Moderate resolution may miss small, sparse and nearshore kelp forests; cloud cover can limit data availability.",
      links: [
        {
          text: "Metadata Record",
          url: "https://doi.org/10.21966/xc7x-9207"
        },
      ],
      imageSrc: "images/landsat_data_img.jpg",
      imagePlaceholder: "Landsat kelp data visualization",
      imageCaption: "Large offshore beds (red pixels) visible offshore from Port Hardy, British Columbia. Landsat image from May 24th, 2023, 30 m spatial resolution (image courtesy of the USGS).",
      attribution: {
        text: "This dataset was co-produced by the Woods Hole Oceanographic Institution Global Kelp Canopy Dynamics project and the Hakai Institute. For complete data attribution and methodology, refer to the associated metadata record. Funding for the work has been supported by the Tula Foundation and the NASA Ocean Biology and Biogeochemistry (Grant #80NSSC21K1429).",
        logos: [
          { src: "images/hakai_logo.jpg", alt: "Hakai Institute", darkBg: false },
          { src: "images/whoi_logo.png", alt: "Woods Hole Oceanographic Institution", darkBg: false },
        ],
      },
    },
    {
      id: "planet-kelp-data",
      title: "Planet-Derived Kelp Data",
      eyebrow: "Satellite · 3 m",
      isBeta: true,
      betaNote: "Planet satellite data are currently undergoing validation and are provided here to inform future decisions about data types and representation within KelpExplorer. These data have not yet been fully validated and should be interpreted with caution. Coverage across British Columbia is incomplete and may not yet be available for all regions and/or years.",
      metadata: [
        { label: "Resolution", value: "High (3 m)" },
        { label: "Coverage", value: "Central Coast (coast-wide coming soon)" },
        { label: "Temporal Range", value: "2021–2025" },
        { label: "Representation", value: "Annual maximum surface canopy extent (rasters)" },
      ],
      description: "Planet's constellation of satellites provides high-resolution imagery (3 m) that enables detection of smaller and fringing nearshore kelp beds that are missed by moderate-resolution sensors. More frequent revisit times (almost near daily) provide improved chances of capturing low-tide, cloud-free imagery.",
      bestFor: [
        "Fine-scale kelp mapping",
        "Detecting small and nearshore kelp beds",
        "Monitoring short-term and seasonal change",
        "Validating and complementing other satellite-derived products (e.g. Landsat)",
      ],
      limitations: "Shorter temporal record limits long-term trend analysis; cloud cover can reduce data availability, particularly along BC's coast; data access and processing costs are higher than open-access sensors such as Landsat.",
      links: [],
      imageSrc: "images/planet_data_ex.png",
      imagePlaceholder: "Planet kelp data visualization",
      imageCaption: "Planet satellite image (3 m resolution) near Gosling Island on the Central Coast of British Columbia.",
      attribution: {
        text: "This dataset was produced by the Hakai Institute.",
        logos: [
          { src: "images/hakai_logo.jpg", alt: "Hakai Institute", darkBg: false },
        ],
      },
    },
    {
      id: "aco-kelp-data",
      title: "Airborne Coastal Observatory (ACO)-Derived Kelp Data",
      eyebrow: "Aircraft · 10–20 cm",
      metadata: [
        { label: "Resolution", value: "High (10-20cm scale)" },
        { label: "Coverage", value: "Regional coastal surveys" },
        { label: "Temporal Range", value: "Annual data 2020-2024" },
        { label: "Representation", value: "Polygons of kelp extents" },
        { label: "Data Type", value: "File Geodatabase Feature Class (available upon request)" },
      ],
      description: "The Airborne Coastal Observatory uses PhaseOne cameras to deliver high-resolution kelp canopy maps across broader coastal regions. ACO data bridges the gap between drone-scale detail and satellite-scale coverage.",
      bestFor: [
        "Regional kelp assessments of species-level kelp forest extent",
        "Detailed coastline mapping",
        "Ground truthing and validation of satellite-derived products",
      ],
      limitations: "Campaign-based availability; not continuous temporal coverage.",
      links: [
        {
          text: "Metadata Record 2020-2022",
          url: "https://doi.org/10.21966/kqzp-f639",
        },
        {
          text: "Metadata Record 2023",
          url: "https://doi.org/10.21966/qs1b-g693",
        },
        {
          text: "Metadata Record 2024",
          url: "https://doi.org/10.21966/w08z-zk15",
        },
      ],
      imageSrc: "images/aco_data_ex.png",
      imagePlaceholder: "ACO kelp data visualization",
      imageCaption: "Fixed-wing 4-band image (0.1 m resolution) shown in false cover over a complex reef with kelp forests present, near Gosling Island on the Central Coast of British Columbia (image courtesy of the Hakai Institute).",
      attribution: {
        text: "This dataset was produced by the Hakai Institute's Airborne Coastal Observatory. For complete data attribution and methodology, refer to the associated metadata records.",
        logos: [
          { src: "images/hakai_logo.jpg", alt: "Hakai Institute", darkBg: false },
        ],
      },
    },
    {
      id: "drone-kelp-data",
      title: "Drone Kelp Data",
      eyebrow: "Drone · cm scale",
      metadata: [
        { label: "Resolution", value: "Ultra-high (centimeter-scale)" },
        { label: "Coverage", value: "11 small sites on the Central Coast of BC" },
        { label: "Temporal Range", value: "Annual Data 2015 - 2025" },
        { label: "Representation", value: "Polygons of kelp extents" },
        { label: "Data Type", value: "File Geodatabase Feature Class" },
      ],
      description: "This data package includes a geodatabase which includes:\n• Polygon vector features of canopy kelp\n• Polygon vector features of the area of interest (AOI) of each monitoring site\n• A metadata report (.pdf) which describes methods for imagery collection, generating orthomosaics and delineating kelp extent.\n• Data dictionary (spreadsheet) which describes the attributes of the polygon vector features for canopy kelp.\n\nDrone surveys capture the highest resolution imagery of kelp canopy available. These datasets provide centimeter-scale detail, enabling precise mapping of individual kelp plants and canopy structure.",
      bestFor: [
        "Detailed site assessments of species-level canopy extent",
        "Monitoring small-scale restoration projects",
        "Research requiring fine-scale canopy metrics",
      ],
      limitations: "Limited geographic extent; data availability depends on survey campaigns.",
      links: [
        {
          text: "Metadata Record",
          url: "https://doi.org/10.21966/9cbv-ra30",
        },
        {
          text: "Direct download .zip (42.6mb)",
          url: "https://github.com/HakaiInstitute/kelp-drone-mapping-data/archive/refs/tags/v1.0.zip",
        },
      ],
      imageSrc: "images/drone_data_ex.png",
      imagePlaceholder: "Drone kelp data visualization",
      imageCaption: "Example of kelp species data derived from drone imagery at a long-term monitoring site near Gosling Island on the Central Coast of British Columbia (image courtesy of the Hakai Institute).",
      attribution: {
        text: "This dataset was produced by the Hakai Institute. For complete data attribution and methodology, refer to the associated metadata record.",
        logos: [
          { src: "images/hakai_logo.jpg", alt: "Hakai Institute", darkBg: false },
        ],
      },
    },
  ];

  const quickNav = [
    ...datasetSections.map((s) => ({
      label: s.title.includes("Airborne")
        ? "ACO"
        : s.title.split("-")[0].split(" ")[0],
      hash: s.id,
    })),
    { label: "Methods", hash: trendAnalysisSection.id },
  ];

  return (
    <div className="data-page scrollable-container">
      {/* Header with Navigation */}
      <header className="header">
        <div className="header-content">
          <RouterLink to="/" className="logo">
            KelpExplorer
          </RouterLink>
          <Navigation />
          <a href="https://hakai.org" className="hakai-logo-link" target="_blank" rel="noopener noreferrer">
            <img src={`${import.meta.env.BASE_URL}images/hakai-institute-logo-on-red-no-tagline.svg`} alt="Hakai Institute" />
          </a>
        </div>
      </header>

      {/* Intro */}
      <section className="data-intro">
        <h1 className="data-intro-title">{headerSection.title}</h1>
        <p className="data-intro-description">{headerSection.content}</p>
        <nav className="data-intro-nav" aria-label="Datasets on this page">
          {quickNav.map((item) => (
            <RouterLink
              key={item.hash}
              to={`#${item.hash}`}
              className="data-intro-chip"
            >
              {item.label}
            </RouterLink>
          ))}
        </nav>
      </section>

      <div className="home-divider" role="presentation" />

      {/* Dataset Sections */}
      {datasetSections.map((section, sectionIndex) => (
        <section
          id={section.id}
          key={section.id}
          className={`data-section data-reveal${
            sectionIndex % 2 === 1 ? " data-section--reverse" : ""
          }`}
        >
          <div className="data-section-text">
            <p className="data-section-eyebrow">{section.eyebrow}</p>
            <h2 className="data-section-title">
              {section.title}
              {section.isBeta && <span className="data-beta-chip">Beta</span>}
            </h2>

            {section.betaNote && (
              <div className="data-beta-note">
                <strong>Beta Note:</strong> {section.betaNote}
              </div>
            )}

            {section.links.length > 0 && (
              <div className="data-section-links">
                {section.links.map((link, index) => (
                  <a
                    key={index}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="data-section-link"
                  >
                    {link.text}
                    <ExternalLinkIcon />
                  </a>
                ))}
              </div>
            )}

            {section.metadata && (
              <dl className="data-meta">
                {section.metadata.map((item, index) => (
                  <div className="data-meta-row" key={index}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {section.description && (
              <p className="data-section-body">{section.description}</p>
            )}

            {section.bestFor && section.bestFor.length > 0 && (
              <div className="data-section-list-block">
                <h3 className="data-section-subheading">Best for</h3>
                <ul className="data-section-list">
                  {section.bestFor.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {section.limitations && (
              <div className="data-section-list-block">
                <h3 className="data-section-subheading">Limitations</h3>
                <p className="data-section-body data-section-body--tight">
                  {section.limitations}
                </p>
              </div>
            )}
          </div>

          <div className="data-section-media">
            {section.imageSrc ? (
              <figure className="data-figure">
                <div className="data-figure-frame">
                  <img
                    src={`${import.meta.env.BASE_URL}${section.imageSrc}`}
                    alt={section.imagePlaceholder}
                    loading="lazy"
                  />
                </div>
                {section.imageCaption && (
                  <figcaption>{section.imageCaption}</figcaption>
                )}
              </figure>
            ) : (
              <div className="data-figure-placeholder">
                [Image: {section.imagePlaceholder}]
              </div>
            )}
          </div>

          {section.attribution && (
            <div className="data-attribution">
              <h3 className="data-section-subheading">
                Data Attribution &amp; Credits
              </h3>
              <div className="data-attribution-row">
                {(section.attribution.logos ?? []).map((logo, i) => (
                  <span
                    key={i}
                    className={`data-attribution-logo${
                      logo.darkBg ? " data-attribution-logo--dark" : ""
                    }`}
                  >
                    <img
                      src={`${import.meta.env.BASE_URL}${logo.src}`}
                      alt={logo.alt}
                    />
                  </span>
                ))}
                <p className="data-attribution-text">
                  {section.attribution.text}
                </p>
              </div>
            </div>
          )}
        </section>
      ))}

      {/* Trend Analysis Section */}
      <section
        id={trendAnalysisSection.id}
        className="data-trend data-reveal"
      >
        <p className="data-section-eyebrow">Methods</p>
        <h2 className="data-section-title">{trendAnalysisSection.title}</h2>
        <p className="data-section-body">{trendAnalysisSection.content}</p>

        <div className="data-trend-stats">
          {trendAnalysisSection.stats.map((stat, index) => (
            <div className="data-trend-stat" key={index}>
              <p className="data-trend-stat-label">{stat.label}</p>
              <p className="data-trend-stat-description">{stat.description}</p>
            </div>
          ))}
        </div>

        <div className="data-section-list-block">
          <h3 className="data-section-subheading">Important considerations</h3>
          <ul className="data-section-list">
            {trendAnalysisSection.considerations.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};

export default DataPage;
