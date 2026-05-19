import { useEffect } from "react";
import { useLocation, Link as RouterLink } from "react-router-dom";
import {
  Box,
  Typography,
  Container,
  Link,
} from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import "./DataPage.css";
import Navigation from "../components/Navigation";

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

  const headerSection = {
    title: "KelpExplorer Data Products",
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
        text: "This dataset was co-produced by the Woods Hole Oceanographic Institution and the Hakai Institute. These data are also part of KelpWatch. For complete data attribution and methodology, refer to the associated metadata record. Funding for the work has been supported by the Tula Foundation.",
        logos: [
          { src: "images/hakai_logo.jpg", alt: "Hakai Institute", darkBg: false },
          { src: "images/whoi_logo.png", alt: "Woods Hole Oceanographic Institution", darkBg: false },
        ],
      },
    },
    {
      id: "sentinel-kelp-data",
      title: "Sentinel-2-Derived Kelp Data (BETA)",
      isBeta: true,
      betaNote: "These data are currently being validated and are provided here to inform future decisions about data types and representation within KelpExplorer.",
      metadata: [
        { label: "Resolution", value: "Medium (10 m)" },
        { label: "Coverage", value: "British Columbia" },
        { label: "Temporal Range", value: "2015–2025" },
        { label: "Representation", value: "Annual maximum surface canopy extent (rasters)" },
      ],
      description: "Sentinel-2 constellation of satellites (2A and 2B) collects medium resolution imagery (10 m) at a coast-wide scale every 2–5 days. These more frequent revisit times provide improved chances of capturing low-tide, cloud-free imagery. At 10 m, fringing and sparse kelp beds are less likely to be detected by Sentinel-2. For more details please refer to [MOHSEN PAPER].",
      bestFor: [
        "Regional and coast-wide kelp mapping",
        "Monitoring recent change in kelp forest extent",
      ],
      limitations: "Shorter temporal record limits long-term trend analysis; cloud cover can reduce data availability, particularly along BC's coast. At 10 m, fringing and sparse kelp beds are less likely to be detected by Sentinel-2.",
      links: [],
      imageSrc: "images/sentinel_example.png",
      imagePlaceholder: "Sentinel-2 kelp data visualization",
      imageCaption: "Kelp forests as seen from a Sentinel-2 satellite image (kelp shown in red).",
      attribution: {
        text: "This dataset was produced by the University of Victoria Spectral Lab in partnership with the Namgis First Nation, Hakai Institute, UVic Computer Science Lab and Vertex. For complete data attribution and methodology, refer to the associated metadata record. Funding was provided by the Canadian Space Agency, Tula Foundation, …",
        logos: [
          { src: "images/spectral_logo.png", alt: "UVic Spectral Lab", darkBg: false },
          { src: "images/csa_logo.png", alt: "Canadian Space Agency", darkBg: false },
          { src: "images/namgis_logo.jpg", alt: "Namgis First Nation", darkBg: false },
          { src: "images/hakai_logo.jpg", alt: "Hakai Institute", darkBg: false },
          { src: "images/vertex_logo.png", alt: "Vertex", darkBg: false },
        ],
      },
    },
    {
      id: "planet-kelp-data",
      title: "Planet-Derived Kelp Data (BETA)",
      isBeta: true,
      betaNote: "These data are currently being validated and are provided here to inform future decisions about data types and representation within KelpExplorer.",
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
      imageSrc: "images/Planet.png",
      imagePlaceholder: "Planet kelp data visualization",
      imageCaption: null,
    },
    {
      id: "aco-kelp-data",
      title: "Airborne Coastal Observatory (ACO)-Derived Kelp Data",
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
      imageSrc: "images/aco_data_img.jpg",
      imagePlaceholder: "ACO kelp data visualization",
      imageCaption: "Fixed-wing 4-band image (0.1 m resolution) shown in false cover over a complex reef with kelp forests present (image courtesy of the Hakai Institute).",
    },
    {
      id: "drone-kelp-data",
      title: "Drone Kelp Data",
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
      imageSrc: "images/drone_data_img.jpg",
      imagePlaceholder: "Drone kelp data visualization",
      imageCaption: "Example of kelp species data derived from drone imagery at a long-term monitoring site (image courtesy of the Hakai Institute).",
    },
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
        </div>
      </header>

      <Container maxWidth="xl" sx={{ mt: "20px", pb: 6 }}>
        {/* Header Section */}
        <Box sx={{ textAlign: "center", py: 6 }}>
          <Typography
            variant="h2"
            sx={{
              fontSize: "3rem",
              fontWeight: 800,
              background: "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              mb: 2,
            }}
          >
            {headerSection.title}
          </Typography>
          <Typography
            variant="h6"
            sx={{
              fontSize: "1.25rem",
              color: "#475569",
              lineHeight: 1.8,
              maxWidth: "900px",
              mx: "auto",
              mt: 3,
            }}
          >
            {headerSection.content}
          </Typography>
        </Box>

        {/* Dataset Sections */}
        {datasetSections.map((section) => (
          <Box
            id={section.id}
            key={section.id}
            sx={{
              mb: 4,
              backgroundColor: "white",
              borderRadius: 2,
              boxShadow: "0 10px 40px rgba(0, 0, 0, 0.08)",
              overflow: "hidden",
            }}
          >
            <Box sx={{ p: 4 }}>
              <Typography
                variant="h4"
                sx={{
                  fontSize: "2rem",
                  fontWeight: 700,
                  color: "#134e4a",
                  mb: 3,
                }}
              >
                {section.title}
              </Typography>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 4,
                }}
              >
                <Box>
                  {/* Beta note */}
                  {section.betaNote && (
                    <Box
                      sx={{
                        mb: 3,
                        p: 2,
                        backgroundColor: "#fef9c3",
                        border: "1px solid #fde047",
                        borderRadius: 1.5,
                      }}
                    >
                      <Typography
                        sx={{ fontSize: "0.95rem", color: "#713f12", lineHeight: 1.6 }}
                      >
                        <strong>Note about Beta products:</strong> {section.betaNote}
                      </Typography>
                    </Box>
                  )}

                  {/* Links at top */}
                  {section.links.length > 0 && (
                    <Box sx={{ mb: 3, display: "flex", gap: 2, flexWrap: "wrap" }}>
                      {section.links.map((link, index) => (
                        <Link
                          key={index}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 0.5,
                            color: "#0f766e",
                            textDecoration: "none",
                            fontWeight: 600,
                            fontSize: "0.95rem",
                            "&:hover": {
                              textDecoration: "underline",
                            },
                          }}
                        >
                          {link.text}
                          <OpenInNewIcon sx={{ fontSize: "1rem" }} />
                        </Link>
                      ))}
                    </Box>
                  )}

                  {/* Metadata */}
                  {section.metadata && (
                    <Box sx={{ mb: 3 }}>
                      {section.metadata.map((item, index) => (
                        <Box key={index} sx={{ mb: 0.5 }}>
                          <Typography
                            component="span"
                            sx={{
                              fontWeight: 600,
                              color: "#1e293b",
                              fontSize: "1rem",
                            }}
                          >
                            {item.label}:
                          </Typography>{" "}
                          <Typography
                            component="span"
                            sx={{
                              color: "#475569",
                              fontSize: "1rem",
                            }}
                          >
                            {item.value}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  )}

                  {/* Description */}
                  {section.description && (
                    <Typography
                      variant="body1"
                      sx={{
                        fontSize: "1.125rem",
                        color: "#475569",
                        lineHeight: 1.8,
                        mb: 3,
                        whiteSpace: "pre-line",
                      }}
                    >
                      {section.description}
                    </Typography>
                  )}

                  {/* Best For */}
                  {section.bestFor && section.bestFor.length > 0 && (
                    <Box sx={{ mb: 2 }}>
                      <Typography
                        sx={{
                          fontWeight: 600,
                          color: "#1e293b",
                          fontSize: "1.05rem",
                          mb: 1,
                        }}
                      >
                        Best for:
                      </Typography>
                      <Box component="ul" sx={{ pl: 3, m: 0 }}>
                        {section.bestFor.map((item, index) => (
                          <li key={index}>
                            <Typography
                              sx={{
                                color: "#475569",
                                fontSize: "1rem",
                                lineHeight: 1.6,
                              }}
                            >
                              {item}
                            </Typography>
                          </li>
                        ))}
                      </Box>
                    </Box>
                  )}

                  {/* Limitations */}
                  {section.limitations && (
                    <Box>
                      <Typography
                        sx={{
                          fontWeight: 600,
                          color: "#1e293b",
                          fontSize: "1.05rem",
                          mb: 0.5,
                        }}
                      >
                        Limitations:
                      </Typography>
                      <Typography
                        sx={{
                          color: "#475569",
                          fontSize: "1rem",
                          lineHeight: 1.6,
                        }}
                      >
                        {section.limitations}
                      </Typography>
                    </Box>
                  )}
                </Box>

                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "flex-start",
                  }}
                >
                  {section.imageSrc ? (
                    <Box
                      sx={{
                        borderRadius: 2,
                        overflow: "hidden",
                        width: "100%",
                        minHeight: 400,
                      }}
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}${section.imageSrc}`}
                        alt={section.imagePlaceholder}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          borderRadius: "8px",
                        }}
                      />
                    </Box>
                  ) : (
                    <Box
                      sx={{
                        background:
                          "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)",
                        borderRadius: 2,
                        p: 3,
                        textAlign: "center",
                        color: "white",
                        fontStyle: "italic",
                        minHeight: 400,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "100%",
                      }}
                    >
                      <Typography variant="body1" sx={{ opacity: 0.9 }}>
                        [Image: {section.imagePlaceholder}]
                      </Typography>
                    </Box>
                  )}
                  {section.imageCaption && (
                    <Typography
                      variant="caption"
                      sx={{
                        color: "#64748b",
                        fontSize: "0.875rem",
                        mt: 1.5,
                        lineHeight: 1.5,
                        fontStyle: "italic",
                      }}
                    >
                      {section.imageCaption}
                    </Typography>
                  )}
                </Box>
              </Box>
            </Box>

            {/* Attribution */}
            {section.attribution && (
              <Box
                sx={{
                  px: 4,
                  pb: 4,
                  pt: 3,
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <Typography
                  sx={{
                    fontWeight: 600,
                    color: "#1e293b",
                    fontSize: "0.9rem",
                    mb: 1.5,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                  }}
                >
                  Data Attribution &amp; Credits
                </Typography>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 3,
                    flexWrap: "wrap",
                  }}
                >
                  {(section.attribution.logos ?? []).map((logo, i) => (
                    <Box
                      key={i}
                      sx={{
                        backgroundColor: logo.darkBg ? "#134e4a" : "transparent",
                        borderRadius: 1.5,
                        p: logo.darkBg ? "8px 14px" : 0,
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}${logo.src}`}
                        alt={logo.alt}
                        style={{ height: 44, width: "auto", display: "block" }}
                      />
                    </Box>
                  ))}
                  <Typography
                    sx={{
                      color: "#64748b",
                      fontSize: "0.875rem",
                      lineHeight: 1.65,
                      flex: 1,
                      minWidth: 200,
                    }}
                  >
                    {section.attribution.text}
                  </Typography>
                </Box>
              </Box>
            )}
          </Box>
        ))}

        {/* Trend Analysis Section */}
        <Box
          id={trendAnalysisSection.id}
          sx={{
            mb: 4,
            backgroundColor: "white",
            borderRadius: 2,
            boxShadow: "0 10px 40px rgba(0, 0, 0, 0.08)",
            overflow: "hidden",
          }}
        >
          <Box sx={{ p: 4 }}>
            <Typography
              variant="h4"
              sx={{
                fontSize: "2rem",
                fontWeight: 700,
                color: "#134e4a",
                mb: 3,
              }}
            >
              {trendAnalysisSection.title}
            </Typography>

            <Typography
              variant="body1"
              sx={{
                fontSize: "1.125rem",
                color: "#475569",
                lineHeight: 1.8,
                mb: 3,
              }}
            >
              {trendAnalysisSection.content}
            </Typography>

            {/* Statistical measures */}
            <Box sx={{ mb: 3 }}>
              <Typography
                sx={{
                  fontWeight: 600,
                  color: "#1e293b",
                  fontSize: "1.05rem",
                  mb: 1.5,
                }}
              >
                Statistical measures displayed:
              </Typography>
              {trendAnalysisSection.stats.map((stat, index) => (
                <Box key={index} sx={{ mb: 1.5 }}>
                  <Typography
                    component="span"
                    sx={{
                      fontWeight: 600,
                      color: "#1e293b",
                      fontSize: "1rem",
                    }}
                  >
                    {stat.label}:
                  </Typography>{" "}
                  <Typography
                    component="span"
                    sx={{
                      color: "#475569",
                      fontSize: "1rem",
                    }}
                  >
                    {stat.description}
                  </Typography>
                </Box>
              ))}
            </Box>

            {/* Considerations */}
            <Box>
              <Typography
                sx={{
                  fontWeight: 600,
                  color: "#1e293b",
                  fontSize: "1.05rem",
                  mb: 1,
                }}
              >
                Important considerations:
              </Typography>
              <Box component="ul" sx={{ pl: 3, m: 0 }}>
                {trendAnalysisSection.considerations.map((item, index) => (
                  <li key={index}>
                    <Typography
                      sx={{
                        color: "#475569",
                        fontSize: "1rem",
                        lineHeight: 1.6,
                      }}
                    >
                      {item}
                    </Typography>
                  </li>
                ))}
              </Box>
            </Box>
          </Box>
        </Box>
      </Container>
    </div>
  );
};

export default DataPage;
