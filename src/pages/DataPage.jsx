import './DataPage.css';

import { useEffect } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';

import { formatYearRange } from '../utils/datasetYears';
import { DATASETS } from '../utils/dataSources';

// This page loads no kelp data, so the static fallbacks are the year source
const datasetRange = (key) => formatYearRange(DATASETS[key].fallbackYears);

const ExternalLinkIcon = () => (
  <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 7.414V10a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
    <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
  </svg>
);

// Shared annual-area rules; each source supplies its own pixel numbers
const annualKelpMethods = ({ hexArea, pixelSize, pixels, minPixels, pixelArea }) => [
  'Grid: the kelp search area is divided into hexagons, and every hexagon that touches it is checked.',
  `Which hexagons get statistics: a pixel counts as kelp in a year when it is detected as kelp at least 3 times that year. A hexagon gets statistics when the most kelp ever detected in it, in any year, covers at least 0.675% of its area (${hexArea} at ${pixelSize} is ${pixels} pixels, so ${minPixels} kelp pixels). Hexagons searched without reaching that amount have no statistics and show as the light "searched areas" wash on the map. Hexagons with no valid imagery are not shown.`,
  "Which years get a value: a pixel counts as observed in a year when it was viewed at least 3 times. A year gets a value when the observed pixels reach 75% of the hexagon's peak kelp pixel count. Years without enough observations stay blank and are hatched on the map.",
  `Annual area: the number of kelp pixels in that year multiplied by the area of one pixel (${pixelArea}).`,
];

// Landsat counts clear-look habitat and works by quarter (Bell et al. 2023)
const LANDSAT_METHODS = [
  'Grid: 10 km² hexagons that touch the potential kelp area.',
  'Which hexagons get statistics: Landsat counts habitat rather than kelp, meaning pixels with a clear (cloud-free) look in at least one quarter. A hexagon gets statistics when that habitat covers at least 0.675% of its area (75 of its 11,111 pixels of 30 m). Hexagons below that had too little clear habitat seen, and show as the light "searched areas" wash on the map. A hexagon with enough habitat but no kelp is reported as 0 m².',
  "Which years get a value: a quarter passes when its clear pixels reach 75% of the hexagon's habitat. A year is blank (hatched on the map) when the July to September quarter fails or two or more quarters fail; if the data hold only one quarter that year, that one must pass.",
  "Annual area: detection-scaled area. Each pixel contributes 900 m² multiplied by the share of its clear looks in a quarter that saw kelp, taking each pixel's highest quarter of the year (maximum extent).",
];

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DataPage = () => {
  const location = useLocation();

  // Scroll to section when URL changes
  useEffect(() => {
    const hash = location.hash.replace('#', '');
    if (hash) {
      const element = document.getElementById(hash);
      if (element) {
        element.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    }
  }, [location.hash]);

  // Scroll-triggered reveal for sections. Skipped entirely when the page is
  // opened with a hash: the jump to the anchor can outrun the observer,
  // leaving the target section invisible. Also skipped where
  // IntersectionObserver is unavailable, so the content still renders.
  useEffect(() => {
    const elements = document.querySelectorAll('.data-reveal');

    if (
      typeof IntersectionObserver === 'undefined' ||
      window.location.hash ||
      prefersReducedMotion()
    ) {
      elements.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -60px 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const headerSection = {
    title: 'Data Products',
    content:
      'KelpExplorer provides access to multiple distinct kelp canopy datasets derived from different remote sensing platforms. Each dataset offers unique advantages in spatial resolution, temporal coverage, and geographic extent.',
  };

  const datasetSections = [
    {
      id: 'landsat-kelp-data',
      title: 'Landsat-Derived Kelp Data',
      navLabel: 'Landsat',
      eyebrow: 'Satellite · 30 m',
      metadata: [
        { label: 'Resolution', value: 'Moderate (30-meter pixels)' },
        { label: 'Coverage', value: 'Coastwide' },
        { label: 'Temporal Range', value: `Annual (${datasetRange('landsat')})` },
        {
          label: 'Representation',
          value: 'Raster of kelp detections as percentage of satellite passes',
        },
        { label: 'Data Type', value: 'Tiff files (currently under review)' },
      ],
      methods: LANDSAT_METHODS,
      description:
        'Landsat provides the longest continuous satellite record of kelp canopy extent. These datasets enable analysis of long-term trends, seasonal patterns, and responses to climatic events across entire coastlines.',
      bestFor: [
        'Long-term trend analysis',
        'Coastwide kelp monitoring',
        'Climate impact studies',
        'Seasonal and interannual variability',
      ],
      limitations:
        'Moderate resolution may miss small, sparse and nearshore kelp forests; cloud cover can limit data availability.',
      links: [
        {
          text: 'Metadata Record',
          url: 'https://doi.org/10.21966/xc7x-9207',
        },
      ],
      imageSrc: 'images/Landsat.jpg',
      imagePlaceholder: 'Landsat image of kelp',
      imageCaption:
        'Landsat satellite image (30 m) shown in false-colour captured August 17th, 2014 near Goose Island, British Columbia. Image courtesy of the USGS.',
      attribution: {
        text: 'This dataset was co-produced by the Woods Hole Oceanographic Institution Global Kelp Canopy Dynamics project and the Hakai Institute. For complete data attribution and methodology, refer to the associated metadata record. Funding for the work has been supported by the Tula Foundation and the NASA Ocean Biology and Biogeochemistry (Grant #80NSSC21K1429).',
        logos: [
          { src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false },
          {
            src: 'images/whoi_logo.png',
            alt: 'Woods Hole Oceanographic Institution',
            darkBg: false,
          },
        ],
      },
    },
    {
      id: 'sentinel-kelp-data',
      title: 'Sentinel-2-Derived Kelp Data',
      navLabel: 'Sentinel-2',
      hidden: DATASETS.sentinel.hidden,
      eyebrow: 'Satellite · 10 m',
      isBeta: true,
      betaNote:
        'Sentinel-2 data are currently undergoing validation and are provided here to inform future decisions about data types and representation within KelpExplorer. These data have not yet been fully validated and should be interpreted with caution.',
      metadata: [
        { label: 'Resolution', value: 'Medium (10 m)' },
        { label: 'Coverage', value: 'British Columbia' },
        { label: 'Temporal Range', value: datasetRange('sentinel') },
        { label: 'Representation', value: 'Annual maximum surface canopy extent (rasters)' },
      ],
      methods: annualKelpMethods({
        hexArea: '5 km²',
        pixelSize: '10 m',
        pixels: '50,000',
        minPixels: '338',
        pixelArea: '100 m²',
      }),
      description:
        'The Sentinel-2 constellation (2A and 2B) collects medium-resolution imagery (10 m) at a coast-wide scale every 2–5 days. These more frequent revisit times provide improved chances of capturing low-tide, cloud-free imagery, filling the gap between the long Landsat record and higher-resolution commercial imagery.',
      bestFor: [
        'Regional and coast-wide kelp mapping',
        'Monitoring recent change in kelp forest extent',
        'Complementing the longer Landsat record at finer resolution',
      ],
      limitations:
        "Shorter temporal record limits long-term trend analysis; cloud cover can reduce data availability, particularly along BC's coast. At 10 m, fringing and sparse kelp beds are less likely to be detected.",
      links: [
        {
          text: 'Publication: Ghanbari et al. (2026)',
          url: 'https://doi.org/10.3390/rs18203604',
        },
      ],
      imageSrc: 'images/sentinel_example.png',
      imagePlaceholder: 'Sentinel-2 image of kelp',
      imageCaption:
        'Sentinel-2 satellite image (10 m) shown in false-colour, with kelp canopy appearing red.',
      attribution: {
        text: 'This dataset was produced by the University of Victoria Spectral Lab in partnership with the Nam̓gis First Nation, the Hakai Institute, the UVic Computer Science Lab, and Vertex. For complete data attribution and methodology, refer to the associated metadata record. Funding was provided by the Canadian Space Agency and the Tula Foundation.',
        logos: [
          { src: 'images/spectral_logo.png', alt: 'UVic Spectral Lab', darkBg: false },
          { src: 'images/csa_logo.png', alt: 'Canadian Space Agency', darkBg: false },
          { src: 'images/namgis_logo.jpg', alt: 'Nam̓gis First Nation', darkBg: false },
          { src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false },
          { src: 'images/vertex_logo.png', alt: 'Vertex', darkBg: false },
        ],
      },
    },
    {
      id: 'planet-kelp-data',
      title: 'Planet-Derived Kelp Data',
      navLabel: 'Planet',
      eyebrow: 'Satellite · 3 m',
      isBeta: true,
      betaNote:
        'Planet satellite data are currently undergoing validation and are provided here to inform future decisions about data types and representation within KelpExplorer. These data have not yet been fully validated and should be interpreted with caution. Coverage across British Columbia is incomplete and may not yet be available for all regions and/or years.',
      metadata: [
        { label: 'Resolution', value: 'High (3 m)' },
        { label: 'Coverage', value: 'Coastwide' },
        { label: 'Temporal Range', value: datasetRange('planet') },
        { label: 'Representation', value: 'Annual maximum surface canopy extent (rasters)' },
      ],
      methods: annualKelpMethods({
        hexArea: '1 km²',
        pixelSize: '3 m',
        pixels: 'about 111,111',
        minPixels: 'about 750',
        pixelArea: '9 m²',
      }),
      description:
        "Planet's constellation of satellites provides high-resolution imagery (3 m) that enables detection of smaller and fringing nearshore kelp beds that are missed by moderate-resolution sensors. More frequent revisit times (almost near daily) provide improved chances of capturing low-tide, cloud-free imagery.",
      bestFor: [
        'Fine-scale kelp mapping',
        'Detecting small and nearshore kelp beds',
        'Monitoring short-term and seasonal change',
        'Validating and complementing other satellite-derived products (e.g. Landsat)',
      ],
      limitations:
        "Shorter temporal record limits long-term trend analysis; cloud cover can reduce data availability, particularly along BC's coast; data access and processing costs are higher than open-access sensors such as Landsat.",
      links: [],
      imageSrc: 'images/Planet_v2.jpg',
      imagePlaceholder: 'Planet image of kelp',
      imageCaption:
        'Planet satellite image (3 m) shown in false-colour captured September 14th, 2025 near Goose Island, British Columbia. Image courtesy of Planet.',
      attribution: {
        text: 'This dataset was produced by the Hakai Institute.',
        logos: [{ src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false }],
      },
    },
    {
      id: 'aco-kelp-data',
      title: 'Airborne Coastal Observatory (ACO)-Derived Kelp Data',
      navLabel: 'ACO',
      eyebrow: 'Aircraft · 10–20 cm',
      metadata: [
        { label: 'Resolution', value: 'High (10-20cm scale)' },
        { label: 'Coverage', value: 'Regional coastal surveys' },
        { label: 'Temporal Range', value: `Annual data ${datasetRange('aco')}` },
        { label: 'Representation', value: 'Polygons of kelp extents' },
        { label: 'Data Type', value: 'File Geodatabase Feature Class (available upon request)' },
      ],
      description:
        'The Airborne Coastal Observatory uses PhaseOne cameras to deliver high-resolution kelp canopy maps across broader coastal regions. ACO data bridges the gap between drone-scale detail and satellite-scale coverage.',
      bestFor: [
        'Regional kelp assessments of species-level kelp forest extent',
        'Detailed coastline mapping',
        'Ground truthing and validation of satellite-derived products',
      ],
      limitations: 'Campaign-based availability; not continuous temporal coverage.',
      links: [
        {
          text: 'Metadata Record 2020-2022',
          url: 'https://doi.org/10.21966/kqzp-f639',
        },
        {
          text: 'Metadata Record 2023',
          url: 'https://doi.org/10.21966/qs1b-g693',
        },
        {
          text: 'Metadata Record 2024',
          url: 'https://doi.org/10.21966/w08z-zk15',
        },
      ],
      imageSrc: 'images/ACO.jpg',
      imagePlaceholder: 'ACO image of kelp',
      imageCaption:
        'Fixed-wing aerial image (0.1 m) shown in false colour captured July 14th, 2022 near Goose Island, British Columbia. Image courtesy of the Hakai Institute.',
      attribution: {
        text: "This dataset was produced by the Hakai Institute's Airborne Coastal Observatory. For complete data attribution and methodology, refer to the associated metadata records.",
        logos: [{ src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false }],
      },
    },
    {
      id: 'drone-kelp-data',
      title: 'Drone-Derived Kelp Data',
      navLabel: 'Drone',
      eyebrow: 'Drone · cm scale',
      metadata: [
        { label: 'Resolution', value: 'Ultra-high (centimeter-scale)' },
        { label: 'Coverage', value: '11 small sites on the Central Coast of BC' },
        { label: 'Temporal Range', value: `Annual Data ${datasetRange('drone')}` },
        { label: 'Representation', value: 'Polygons of kelp extents' },
        { label: 'Data Type', value: 'File Geodatabase Feature Class' },
      ],
      description:
        'This data package includes a geodatabase which includes:\n• Polygon vector features of canopy kelp\n• Polygon vector features of the area of interest (AOI) of each monitoring site\n• A metadata report (.pdf) which describes methods for imagery collection, generating orthomosaics and delineating kelp extent.\n• Data dictionary (spreadsheet) which describes the attributes of the polygon vector features for canopy kelp.\n\nDrone surveys capture the highest resolution imagery of kelp canopy available. These datasets provide centimeter-scale detail, enabling precise mapping of individual kelp plants and canopy structure.',
      bestFor: [
        'Detailed site assessments of species-level canopy extent',
        'Monitoring small-scale restoration projects',
        'Research requiring fine-scale canopy metrics',
      ],
      limitations: 'Limited geographic extent; data availability depends on survey campaigns.',
      links: [
        {
          text: 'Metadata Record',
          url: 'https://doi.org/10.21966/9cbv-ra30',
        },
        {
          text: 'Direct download .zip (42.6mb)',
          url: 'https://github.com/HakaiInstitute/kelp-drone-mapping-data/archive/refs/tags/v1.0.zip',
        },
      ],
      imageSrc: 'images/drone.jpg',
      imagePlaceholder: 'Drone image of kelp',
      imageCaption:
        'Drone image (0.05 m) shown in true colour captured August 2nd, 2019, near Gosling Island, British Columbia. Image courtesy of the Hakai Institute.',
      attribution: {
        text: 'This dataset was produced by the Hakai Institute. For complete data attribution and methodology, refer to the associated metadata record.',
        logos: [{ src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false }],
      },
    },
  ].filter((section) => !section.hidden);

  const quickNav = datasetSections.map((s) => ({
    label: s.navLabel,
    hash: s.id,
  }));

  return (
    <div className="data-page scrollable-container">
      {/* Intro */}
      <section className="data-intro">
        <h1 className="data-intro-title">{headerSection.title}</h1>
        <p className="data-intro-description">{headerSection.content}</p>
        <nav className="data-intro-nav" aria-label="Datasets on this page">
          {quickNav.map((item) => (
            <RouterLink key={item.hash} to={`#${item.hash}`} className="data-intro-chip">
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
            sectionIndex % 2 === 1 ? ' data-section--reverse' : ''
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

            {section.description && <p className="data-section-body">{section.description}</p>}

            {section.methods && (
              <div className="data-section-list-block">
                <h3 className="data-section-subheading">How annual kelp area is calculated</h3>
                <ol className="data-section-list">
                  {section.methods.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ol>
              </div>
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
                <p className="data-section-body data-section-body--tight">{section.limitations}</p>
              </div>
            )}

            {section.attribution && (
              <div className="data-attribution">
                <h3 className="data-section-subheading">Data Attribution &amp; Credits</h3>
                <div className="data-attribution-row">
                  {(section.attribution.logos ?? []).map((logo, i) => (
                    <span
                      key={i}
                      className={`data-attribution-logo${
                        logo.darkBg ? ' data-attribution-logo--dark' : ''
                      }`}
                    >
                      <img src={`${import.meta.env.BASE_URL}${logo.src}`} alt={logo.alt} />
                    </span>
                  ))}
                  <p className="data-attribution-text">{section.attribution.text}</p>
                </div>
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
                {section.imageCaption && <figcaption>{section.imageCaption}</figcaption>}
              </figure>
            ) : (
              <div className="data-figure-placeholder">[Image: {section.imagePlaceholder}]</div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
};

export default DataPage;
