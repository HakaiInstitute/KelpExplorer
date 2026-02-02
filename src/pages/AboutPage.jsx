import { useEffect, useState } from "react";
import { useLocation, Link } from "react-router-dom";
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
import Navigation from "../components/Navigation";

const AboutPage = () => {
  const location = useLocation();
  const [imageZoomed, setImageZoomed] = useState(false);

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
    },
    {
      id: "why-map-kelp-forests",
      title: "Why do we map kelp forests?",
      content:
        "Research has shown that kelp forests are facing threats from a suite of increasing stressors including climate change and human impacts. Mapping and monitoring changes in kelp forest canopy through space and time is essential for informing kelp monitoring, conservation, management and restoration.",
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
        url: "https://hakai.org/kelp-mapping-guidebook/",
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
      id: "hexagons-on-map",
      title: "How and why do we use the hexagons on the map?",
      content:
        "When we use remote sensing to map kelp, we identify kelp by evaluating the pixel values measured by the sensor. See for example the Landsat-derived kelp (30m resolution) in the left picture, overlaid on a drone image. We break up the kelp into hexagons to allow us to look at trends in kelp over large areas through time. This way we can focus on trends rather than small changes in detections that can be influenced by tides, clouds, or other local factors. The hexagons also give us a standard area that we can use to examine trends.",
      imagePlaceholder: "Hexagon mapping explanation",
      imageSrc: "images/Landsat_Hex_Pixels_green_compare.jpg",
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
    <div className="about-page">
      {/* Header with Navigation */}
      <header className="header">
        <div className="header-content">
          <Link to="/" className="logo">
            KelpExplorer
          </Link>
          <Navigation />
        </div>
      </header>

      <Container maxWidth="xl" sx={{ mt: "70px", pb: 6 }}>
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
            About KelpExplorer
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
                  gridTemplateColumns: section.hasTable ? "1fr" : "2fr 1fr",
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
                      mb: section.learnMoreLink ? 1.5 : section.hasTable ? 3 : 0,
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
                      <Link
                        href={section.learnMoreLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        sx={{
                          color: "#0f766e",
                          textDecoration: "none",
                          fontWeight: 600,
                          "&:hover": {
                            textDecoration: "underline",
                          },
                        }}
                      >
                        {section.learnMoreLink.text}
                      </Link>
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
                </Box>

                {!section.hasTable && (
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
                            transform: section.id === "what-are-kelp-forests" ? "scale(2.3)" : "scale(1.0)",
                            objectPosition: "center",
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
