import { Box, Typography, Grid, Paper } from "@mui/material";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";

const HexagonStats = ({ selectedHexagon }) => {
  // Calculate statistics
  const values = [];
  for (let year = 1985; year <= 2024; year++) {
    const key = `nKelp_Sum_${year}`;
    if (selectedHexagon[key] !== undefined) {
      values.push(selectedHexagon[key]);
    }
  }
  
  const average = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  const maximum = Math.max(...values);
  const minimum = Math.min(...values);
  
  // Calculate trend
  const years = [];
  for (let year = 1985; year <= 2024; year++) {
    const key = `nKelp_Sum_${year}`;
    if (selectedHexagon[key] !== undefined) {
      years.push(year);
    }
  }
  
  const n = years.length;
  const sumX = years.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = years.reduce((acc, x, i) => acc + x * values[i], 0);
  const sumX2 = years.reduce((acc, x) => acc + x * x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const trendColor = slope > 0 ? "success.main" : slope < 0 ? "error.main" : "text.secondary";
  
  // Calculate R-squared
  const intercept = (sumY - slope * sumX) / n;
  const yMean = sumY / n;
  const ssTotal = values.reduce((acc, y) => acc + Math.pow(y - yMean, 2), 0);
  const ssResidual = values.reduce((acc, y, i) => {
    const yPred = slope * years[i] + intercept;
    return acc + Math.pow(y - yPred, 2);
  }, 0);
  const rSquared = 1 - (ssResidual / ssTotal);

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
              2024 Value
            </Typography>
            <Typography variant="h6" sx={{ color: "success.main", fontWeight: 600 }}>
              {selectedHexagon.nKelp_Sum_2024}
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Average (All Years)
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {average}
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Maximum
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {maximum}
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Minimum
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {minimum}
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
                {slope > 0 ? "+" : ""}{slope.toFixed(1)}
              </Typography>
              <TrendIcon sx={{ fontSize: 20, color: trendColor }} />
            </Box>
          </Box>
        </Grid>
        
        <Grid item xs={6}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              R² Value
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {rSquared.toFixed(3)}
            </Typography>
          </Box>
        </Grid>
      </Grid>
    </Paper>
  );
};

export default HexagonStats;
