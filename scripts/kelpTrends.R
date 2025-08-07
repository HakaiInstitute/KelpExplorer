# Load required libraries
library(tidyverse)
library(lubridate)

# Read the data
data <- read.csv("../public/Kelp_clipped_to_DroneAOIs_20250108.csv")

# Convert img_date to Date type and standardize species names
data <- data %>%
  mutate(
    skp_img_date = as.Date(skp_img_date),
    species_raw = ifelse(is.na(ke_species) | ke_species == "" | ke_species == " ", skp_species, ke_species),
    species = case_when(
      str_detect(tolower(species_raw), "nere") ~ "Nereo",
      str_detect(tolower(species_raw), "macro") ~ "Macro",
      str_detect(tolower(species_raw), "mixed") ~ "Mixed",
      TRUE ~ "Other"
    )
  )

# Identify and print species categorized as "Other"
other_species <- data %>%
  filter(species == "Other") %>%
  distinct(species_raw) %>%
  pull(species_raw)

cat("Species categorized as 'Other':\n")
print(other_species)

# Group by filename, year, siteName, and species, then sum the area
summarized_data <- data %>%
  mutate(year = year(skp_img_date)) %>%
  group_by(ke_filename, year, siteName, species) %>%
  summarize(
    total_area = sum(Shape_Area, na.rm = TRUE),
    .groups = 'drop'
  )

# Average the data for each year and species
yearly_averaged_data <- summarized_data %>%
  group_by(year, siteName, species) %>%
  summarize(
    avg_area = mean(total_area, na.rm = TRUE),
    .groups = 'drop'
  )

# Calculate total area for each year and siteName
total_yearly_data <- yearly_averaged_data %>%
  group_by(year, siteName) %>%
  summarize(
    total_avg_area = sum(avg_area, na.rm = TRUE),
    .groups = 'drop'
  )

# Get unique siteNames
unique_siteNames <- unique(yearly_averaged_data$siteName)

# Function to determine trend label
get_trend_label <- function(model) {
  if (nrow(model$model) < 3) {
    return("Limited data")
  }
  p_value <- summary(model)$coefficients[2, 4]
  slope <- coef(model)[2]
  if (p_value < 0.05) {
    return(ifelse(slope > 0, "Increasing", "Decreasing"))
  } else {
    return("No trend")
  }
}

# Create a plot for each siteName
plot_list <- lapply(unique_siteNames, function(siteName) {
  siteName_data <- yearly_averaged_data %>% 
    filter(siteName == !!siteName) %>%
    mutate(year = as.numeric(year))
  
  total_data <- total_yearly_data %>%
    filter(siteName == !!siteName) %>%
    mutate(year = as.numeric(year))
  
  # Fit linear model
  lm_model <- lm(total_avg_area ~ year, data = total_data)
  trend_label <- get_trend_label(lm_model)
  
  ggplot() +
    geom_col(data = siteName_data, aes(x = year, y = avg_area, fill = species), position = "stack") +
    geom_smooth(data = total_data, aes(x = year, y = total_avg_area), 
                method = "lm", color = "red", se = FALSE) +
    scale_x_continuous(breaks = unique(siteName_data$year)) +
    scale_fill_brewer(palette = "Set1") +
    labs(title = paste("Average Kelp Area Over Time -", siteName),
         subtitle = paste("Trend:", trend_label),
         x = "Year",
         y = "Average Area (m²)",
         fill = "Species") +
    theme_minimal() +
    theme(
      axis.text.x = element_text(angle = 45, hjust = 1),
      panel.background = element_rect(fill = "white", color = NA),
      plot.background = element_rect(fill = "white", color = NA)
    )
})

# Print all plots
for (plot in plot_list) {
  print(plot)
}

# Create output directory if it doesn't exist
output_dir <- "../public"
if (!dir.exists(output_dir)) {
  dir.create(output_dir, recursive = TRUE)
}

# Save all plots with white background
for (i in seq_along(plot_list)) {
  filename <- paste0(output_dir, "/kelp_area_over_time_", unique_siteNames[i], ".png")
  ggsave(filename, 
         plot_list[[i]], 
         width = 12, height = 8, dpi = 300,
         bg = "white")  # Set background to white
}

# Export the yearly averaged data to CSV
csv_filename <- paste0(output_dir, "/kelp_area_yearly_data.csv")
write.csv(yearly_averaged_data, csv_filename, row.names = FALSE)
cat("Data exported to:", csv_filename, "\n")
