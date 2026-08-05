// Year range available for each data source. `region` (DFO subareas) shares the
// Landsat range; both stop at 2023, the last complete Landsat year.
export const getYearRange = (dataSource) => {
  switch (dataSource) {
    case 'drone':
      return { minYear: 2015, maxYear: 2025 };
    case 'aco':
      return { minYear: 2020, maxYear: 2024 };
    case 'sentinel':
      return { minYear: 2020, maxYear: 2024 };
    case 'planet':
      return { minYear: 2021, maxYear: 2025 };
    case 'satellite':
    case 'region':
    default:
      return { minYear: 1985, maxYear: 2023 };
  }
};
