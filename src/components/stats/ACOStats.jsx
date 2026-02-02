import { Box, Typography, Paper, Grid, Chip } from "@mui/material";
import FlightIcon from "@mui/icons-material/Flight";
import TerrainIcon from "@mui/icons-material/Terrain";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import WarningIcon from "@mui/icons-material/Warning";

const ACOStats = ({ selectedACOPolygon, acoKelpData }) => {
  if (!acoKelpData || !selectedACOPolygon) {
    return null;
  }

  // Filter data for the selected region
  const regionData = acoKelpData.filter(
    (d) => d.Regn_name === selectedACOPolygon.regionName,
  );

  if (regionData.length === 0) {
    return null;
  }

  // Calculate statistics
  const years = [...new Set(regionData.map((d) => d.year))].sort();
  const latestYear = Math.max(...years);
  const earliestYear = Math.min(...years);

  // Get latest year data
  const latestYearData = regionData.filter((d) => d.year === latestYear);
  const totalLatestArea = latestYearData.reduce(
    (sum, d) => sum + d.avg_area,
    0,
  );

  // Calculate species breakdown for latest year
  const speciesBreakdown = {
    Macro: latestYearData.find((d) => d.species === "Macro")?.avg_area || 0,
    Nereo: latestYearData.find((d) => d.species === "Nereo")?.avg_area || 0,
    Mixed: latestYearData.find((d) => d.species === "Mixed")?.avg_area || 0,
  };

  // Check for low data quality
  const hasLowDataQuality = regionData.some((d) => d.low_data_flag);

  // Calculate average area across all years
  const yearlyTotals = years.map((year) => {
    const yearData = regionData.filter((d) => d.year === year);
    return yearData.reduce((sum, d) => sum + d.avg_area, 0);
  });
  const averageArea =
    yearlyTotals.reduce((sum, total) => sum + total, 0) / yearlyTotals.length;

  // Calculate trend (simple linear regression)
  const yearIndices = years.map((_, i) => i);
  const meanX = yearIndices.reduce((a, b) => a + b, 0) / yearIndices.length;
  const meanY = yearlyTotals.reduce((a, b) => a + b, 0) / yearlyTotals.length;

  const slope =
    yearIndices.reduce(
      (sum, x, i) => sum + (x - meanX) * (yearlyTotals[i] - meanY),
      0,
    ) / yearIndices.reduce((sum, x) => sum + Math.pow(x - meanX, 2), 0);

  const trend =
    slope > 1000 ? "increasing" : slope < -1000 ? "decreasing" : "stable";
  const trendColor =
    trend === "increasing"
      ? "success"
      : trend === "decreasing"
        ? "error"
        : "info";

  return (
    <Box sx={{ p: 2 }}>
      <Grid container spacing={2}>
        {/* Survey Info */}
        <Grid item xs={12}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              backgroundColor: "rgba(139, 71, 137, 0.05)",
              border: "1px solid rgba(139, 71, 137, 0.2)",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
              <FlightIcon sx={{ color: "#8b4789", mr: 1 }} />
              <Typography variant="subtitle1" fontWeight="medium">
                Airborne Survey Region
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary">
              {selectedACOPolygon.regionName}
            </Typography>
          </Paper>
        </Grid>

        {/* Latest Year Coverage */}
        <Grid item xs={12}>
          <Paper
            elevation={0}
            sx={{ p: 2, backgroundColor: "background.default" }}
          >
            <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
              <TerrainIcon sx={{ color: "primary.main", mr: 1 }} />
              <Typography variant="subtitle2" color="text.secondary">
                Latest Coverage ({latestYear})
              </Typography>
            </Box>
            <Typography variant="h6">
              {(totalLatestArea / 1000000).toFixed(2)} km²
            </Typography>
            <Typography variant="body2" color="text.secondary">
              ({totalLatestArea.toLocaleString()} m²)
            </Typography>
          </Paper>
        </Grid>

        {/* Species Breakdown */}
        <Grid item xs={12}>
          <Paper
            elevation={0}
            sx={{ p: 2, backgroundColor: "background.default" }}
          >
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Species Distribution ({latestYear})
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="body2" sx={{ fontStyle: "italic" }}>Macrocystis pyrifera:</Typography>
                <Typography variant="body2" fontWeight="medium">
                  {((speciesBreakdown.Macro / totalLatestArea) * 100).toFixed(
                    1,
                  )}
                  %
                </Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="body2" sx={{ fontStyle: "italic" }}>Nereocystis luetkeana:</Typography>
                <Typography variant="body2" fontWeight="medium">
                  {((speciesBreakdown.Nereo / totalLatestArea) * 100).toFixed(
                    1,
                  )}
                  %
                </Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="body2">Mixed:</Typography>
                <Typography variant="body2" fontWeight="medium">
                  {((speciesBreakdown.Mixed / totalLatestArea) * 100).toFixed(
                    1,
                  )}
                  %
                </Typography>
              </Box>
            </Box>
          </Paper>
        </Grid>

        {/* Time Range */}
        <Grid item xs={12}>
          <Paper
            elevation={0}
            sx={{ p: 2, backgroundColor: "background.default" }}
          >
            <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
              <CalendarTodayIcon
                sx={{ color: "primary.main", mr: 1, fontSize: 18 }}
              />
              <Typography variant="subtitle2" color="text.secondary">
                Survey Period
              </Typography>
            </Box>
            <Typography variant="body2">
              {earliestYear} - {latestYear} ({years.length} years)
            </Typography>
          </Paper>
        </Grid>

        {/* Trend and Data Quality */}
        <Grid item xs={12}>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Chip
              label={`Trend: ${trend}`}
              color={trendColor}
              size="small"
              variant="outlined"
            />
            {hasLowDataQuality && (
              <Chip
                icon={<WarningIcon />}
                label="Some low quality data"
                color="warning"
                size="small"
                variant="outlined"
              />
            )}
          </Box>
        </Grid>

        {/* Average Area */}
        <Grid item xs={12}>
          <Typography variant="body2" color="text.secondary">
            Average area:{" "}
            <strong>{(averageArea / 1000000).toFixed(2)} km²</strong>
          </Typography>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ACOStats;
