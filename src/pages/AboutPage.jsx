import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Box,
  Typography,
  Container,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import "./AboutPage.css";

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

  const sections = [
    {
      id: "what-are-kelp-forests",
      title: "What are kelp forests?",
      content:
        'Surface canopy-forming kelps (Order Laminariales) are large brown algae found across Earth\'s cool, shallow, coastal waters. In British Columbia, the two main species of kelp - giant kelp (Macrocystis pyrifera) and bull kelp (Nereocystis luetkeana) - grow in dense groups, creating underwater "forests". Kelp forests are important for a variety of reasons: they create habitat for fish, invertebrates and other organisms, play an important role in coastal carbon cycling and are indicators of healthy coastal ecosystems. They are also culturally and economically important to coastal First Nations and communities.',
      imagePlaceholder: "Kelp forest underwater scene",
      imageSrc: "images/kelpBoat.JPG",
      imageScale: 2.4,
      imagePosition: "50% 100%",
    },
    {
      id: "why-map-kelp-forests",
      title: "Why do we map kelp forests?",
      content:
        "Globally, research has shown that kelp forests are facing threats from many stressors including climate change and human impacts (Smale et al., 2013; Krumhansl et al., 2016; Filbee-Dexter & Wernberg, 2018). Mapping and monitoring changes in kelp forest canopy through space and time is essential for informing kelp monitoring, conservation, management and restoration. Because kelp forests are inherently dynamic ecosystems that fluctuate naturally with seasons, storms, and oceanographic conditions, long-term data are essential for distinguishing short-term variability from more persistent, human-driven change. Spatial data on kelp distribution and extent provides a critical baseline against which future change can be measured. These data help identify where to focus conservation efforts and feed into broader marine spatial planning processes. For Indigenous and coastal communities with deep ties to these ecosystems, this information contributes to stewardship decisions grounded in both local knowledge and long-term data.\n\nOver the last several years, research interest in British Columbia's kelp forests has grown considerably, with studies documenting highly variable patterns of change across the province — from declines linked to the 2014–2016 marine heatwave and urchin overgrazing, to areas of long-term persistence identified through century-scale baselines derived from historical British Admiralty charts (Costa et al., 2020; Starko et al., 2024; Mora-Soto et al., 2024). Yet despite this growing body of work, up-to-date kelp maps remain patchy across much of the Province, meaning we still have an incomplete picture of where kelp is thriving, where it is declining, and why. KelpExplorer aims to fill this gap by providing continuous coverage maps and time series of kelp forests for British Columbia — supporting conservation prioritization, evaluation of management effectiveness, marine spatial planning, and stewardship decisions grounded in both scientific data and local knowledge.",
      imagePlaceholder: "Kelp forest mapping visualization",
      imageSrc: "images/KelpExplorer_Triquetta_Labels.jpg",
    },
    {
      id: "how-we-map-kelp-forests",
      title: "How do we map kelp forests?",
      content:
        "On KelpExplorer you will find kelp data for British Columbia from various remote sensing data sources, including: Drone surveys, Fixed-wing aircraft surveys, and Earth observation satellite imagery. Each of these mapping technologies has tradeoffs when it comes to kelp mapping.",
      imagePlaceholder: "Different mapping technologies comparison",
      hasTable: true,
      learnMoreLink: {
        text: "Learn more in the Kelp Mappers Guidebook",
        url: "https://catalogue.hakai.org/dataset/ca-cioos_c074bff6-408b-443a-bdaf-4713f0eadb95",
      },
      tableData: [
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
    },
    {
      id: "how-we-analyze-trends",
      title: "Measuring change over time",
      content:
        "Temporal trends in kelp canopy area are calculated using ordinary least squares (OLS) linear regression. For each selected area (hexagon, region, or survey site), the regression fits a line through annual kelp area measurements to estimate the rate of change over time.",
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
    },
    {
      id: "why-hexagons",
      title: "Why Hexagons?",
      content:
        "The kelp canopy data displayed in KelpExplorer is derived from remote sensing imagery, including satellite, drone, and airborne platforms. Rather than displaying raw pixel-level data, we aggregate kelp observations into hexagonal units following the methods of Bell et al., 2023. This aggregation reduces noise inherent in remotely sensed data—such as variability from atmospheric conditions, sun glint, and mixed pixels at kelp bed edges—and allows us to focus on meaningful regional trends rather than pixel-by-pixel fluctuations. By summarizing data at this scale, KelpExplorer provides a clearer picture of how kelp forests are changing across the coast over time.",
    },
    {
      id: "why-excluded",
      title: "Why Are Some Areas Excluded?",
      content:
        "Certain coastal areas are excluded from KelpExplorer because they don't meet a minimum threshold of kelp canopy based on the full time series. Specifically, hexagons are only included if they exceed a minimum amount of maximum kelp ever observed in that area. This means regions where kelp is super ephemeral or consistently sparse are excluded, as these areas don't provide reliable data for tracking meaningful trends over time. By focusing on areas with sufficient and consistent kelp presence, we ensure that the patterns and trends shown in KelpExplorer are ecologically meaningful and statistically reliable.",
    },
  ];

  const getScaleChip = (scale) => {
    const scaleColors = {
      Local: "#fbbf24",
      Regional: "#60a5fa",
      "Regional + Coast-wide": "#34d399",
    };
    return (
      <Chip
        label={scale}
        size="small"
        sx={{
          backgroundColor: scaleColors[scale],
          color: "white",
          fontWeight: 600,
        }}
      />
    );
  };

  const getResolutionChip = (resolution) => {
    const resColors = {
      "Very High": "#10b981",
      Coarse: "#f87171",
    };
    return (
      <Chip
        label={resolution}
        size="small"
        variant="outlined"
        sx={{
          borderColor: resColors[resolution],
          color: resColors[resolution],
          fontWeight: 600,
        }}
      />
    );
  };

  return (
    <div className="about-page scrollable-container">
      <Container maxWidth="xl" sx={{ mt: "20px", pb: 6 }}>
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
            About
          </Typography>
          <Typography variant="body1" sx={{ fontSize: "1.125rem", color: "#475569", lineHeight: 1.8 }}>
            KelpExplorer was created by the{" "}
            <a href="https://hakai.org/" target="_blank" rel="noopener noreferrer" style={{ color: "#0f766e", fontWeight: 600, textDecoration: "none" }}>
              Hakai Institute
            </a>{" "}
            and is part of {" "}
            <a href="https://coastconnect.ca" target="_blank" rel="noopener noreferrer" style={{ color: "#0f766e", fontWeight: 600, textDecoration: "none" }}>
              CoastConnect
            </a>{" "}
          </Typography>
        </Box>

        {sections.map((section) => (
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
                  gridTemplateColumns: section.hasTable || !section.imageSrc ? "1fr" : "2fr 1fr",
                  gap: 4,
                }}
              >
                <Box>
                  <Typography
                    variant="body1"
                    sx={{
                      fontSize: "1.125rem",
                      color: "#475569",
                      lineHeight: 1.8,
                      mb: section.learnMoreLink
                        ? 1.5
                        : section.hasTable ||
                            section.stats ||
                            section.considerations
                          ? 3
                          : 0,
                      whiteSpace: "pre-line",
                    }}
                  >
                    {section.content}
                  </Typography>

                  {section.learnMoreLink && (
                    <Typography
                      variant="body1"
                      sx={{
                        fontSize: "1.125rem",
                        color: "#475569",
                        lineHeight: 1.8,
                        mb: section.hasTable ? 3 : 0,
                      }}
                    >
                      <a
                        href={section.learnMoreLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: "#0f766e",
                          textDecoration: "none",
                          fontWeight: 600,
                        }}
                      >
                        {section.learnMoreLink.text}
                      </a>
                    </Typography>
                  )}

                  {section.hasTable && (
                    <TableContainer component={Paper} elevation={2}>
                      <Table sx={{ minWidth: 650 }}>
                        <TableHead>
                          <TableRow sx={{ backgroundColor: "#0f766e" }}>
                            <TableCell sx={{ color: "white", fontWeight: 600 }}>
                              Data Source
                            </TableCell>
                            <TableCell sx={{ color: "white", fontWeight: 600 }}>
                              Mapping Scale
                            </TableCell>
                            <TableCell sx={{ color: "white", fontWeight: 600 }}>
                              Species Data
                            </TableCell>
                            <TableCell sx={{ color: "white", fontWeight: 600 }}>
                              Spatial Resolution
                            </TableCell>
                            <TableCell sx={{ color: "white", fontWeight: 600 }}>
                              Temporal Resolution
                            </TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {section.tableData.map((row, index) => (
                            <TableRow
                              key={index}
                              sx={{
                                "&:last-child td, &:last-child th": {
                                  border: 0,
                                },
                                "&:hover": {
                                  backgroundColor: "rgba(15, 118, 110, 0.02)",
                                },
                              }}
                            >
                              <TableCell>
                                <Typography
                                  variant="body2"
                                  sx={{ fontWeight: 600, color: "#1e293b" }}
                                >
                                  {row.dataSource}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                {getScaleChip(row.mappingScale)}
                              </TableCell>
                              <TableCell>
                                {row.speciesData ? (
                                  <CheckCircleIcon sx={{ color: "#10b981" }} />
                                ) : (
                                  <CancelIcon sx={{ color: "#ef4444" }} />
                                )}
                              </TableCell>
                              <TableCell>
                                <Box
                                  sx={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 0.5,
                                  }}
                                >
                                  <Box
                                    sx={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 1,
                                    }}
                                  >
                                    {getResolutionChip(row.spatialResolution)}
                                    <Typography
                                      variant="caption"
                                      sx={{ fontWeight: 600, color: "#64748b" }}
                                    >
                                      {row.resolutionDetail}
                                    </Typography>
                                  </Box>
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      color: "#94a3b8",
                                      fontStyle: "italic",
                                    }}
                                  >
                                    {row.resolutionNote}
                                  </Typography>
                                </Box>
                              </TableCell>
                              <TableCell>
                                <Box
                                  sx={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 0.5,
                                  }}
                                >
                                  <Typography
                                    variant="body2"
                                    sx={{ fontWeight: 600, color: "#475569" }}
                                  >
                                    {row.temporalResolution}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    sx={{ color: "#94a3b8", lineHeight: 1.4 }}
                                  >
                                    {row.temporalNote}
                                  </Typography>
                                </Box>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}

                  {/* Statistical measures */}
                  {section.stats && (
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
                      {section.stats.map((stat, index) => (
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
                  )}

                  {/* Considerations */}
                  {section.considerations && (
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
                        {section.considerations.map((item, index) => (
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
                </Box>

                {!section.hasTable && section.imageSrc && (
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {section.imageSrc ? (
                      <Box
                        sx={{
                          borderRadius: 2,
                          overflow: "hidden",
                          width: "100%",
                          height: 300,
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
                            transform: `scale(${section.imageScale ?? 1.0})`,
                            objectPosition: section.imagePosition ?? "center center",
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
                          minHeight: 200,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "100%",
                        }}
                      >
                        <Typography variant="body1" sx={{ opacity: 0.9 }}>
                          [Image placeholder: {section.imagePlaceholder}]
                        </Typography>
                      </Box>
                    )}
                  </Box>
                )}
              </Box>
            </Box>
          </Box>
        ))}
      </Container>
    </div>
  );
};

export default AboutPage;
