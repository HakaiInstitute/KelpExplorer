import { Box, Typography, Grid, Paper } from "@mui/material";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";

const DroneStats = ({ selectedDronePolygon, droneKelpData }) => {
  // Get the siteName from either properties or directly
  const siteName = selectedDronePolygon?.properties?.siteName || 
                  selectedDronePolygon?.siteName;
  
  if (!siteName || !droneKelpData) return null;
  
  const siteData = droneKelpData.filter(d => d.siteName === siteName);
  
  if (siteData.length === 0) return null;
  
  const years = [...new Set(siteData.map(d => d.year))].sort();
  const totalsByYear = years.map(year => {
    return siteData
      .filter(d => d.year === year)
      .reduce((sum, d) => sum + d.avg_area, 0);
  });
  
  const latestYear = years[years.length - 1];
  const latestTotal = totalsByYear[totalsByYear.length - 1];
  const avgTotal = totalsByYear.reduce((a, b) => a + b, 0) / totalsByYear.length;
  const maxTotal = Math.max(...totalsByYear);
  const minTotal = Math.min(...totalsByYear);
  
  // Calculate trend
  const n = years.length;
  const sumX = years.reduce((a, b) => a + b, 0);
  const sumY = totalsByYear.reduce((a, b) => a + b, 0);
  const sumXY = years.reduce((acc, x, i) => acc + x * totalsByYear[i], 0);
  const sumX2 = years.reduce((acc, x) => acc + x * x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const trendColor = slope > 0 ? "success.main" : slope < 0 ? "error.main" : "text.secondary";
  
  const TrendIcon = slope > 0 ? TrendingUpIcon : slope < 0 ? TrendingDownIcon : TrendingFlatIcon;

  return (
    <Paper
      elevation={0}
      sx={{
        mt: 3,
        p: 2,
        backgroundColor: "grey.50",
        borderRadius: 2,
      }}
    >
      <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 600 }}>
        Statistics
      </Typography>
      
      <Grid container spacing={2}>
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              {latestYear} Total
            </Typography>
            <Typography variant="h6" sx={{ color: "success.main", fontWeight: 600 }}>
              {latestTotal.toFixed(0)} m²
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Average (All Years)
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {avgTotal.toFixed(0)} m²
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Maximum
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {maxTotal.toFixed(0)} m²
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Minimum
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {minTotal.toFixed(0)} m²
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Trend (per year)
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography variant="h6" sx={{ color: trendColor, fontWeight: 600 }}>
                {slope > 0 ? "+" : ""}{slope.toFixed(0)} m²
              </Typography>
              <TrendIcon sx={{ fontSize: 20, color: trendColor }} />
            </Box>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Years of Data
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {years.length}
            </Typography>
          </Box>
        </Grid>
      </Grid>
    </Paper>
  );
};

export default DroneStats;
