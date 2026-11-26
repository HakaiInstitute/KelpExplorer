import DarkModeOutlinedIcon from '@mui/icons-material/esm/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/esm/LightModeOutlined';
import { Tooltip } from '@mui/material';

import { useColorMode } from '../hooks/useColorMode';

/** Header button that flips between light and dark. */
function ColorModeToggle() {
  const { mode, toggleColorMode } = useColorMode();
  const label = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  const Icon = mode === 'dark' ? LightModeOutlinedIcon : DarkModeOutlinedIcon;

  return (
    <Tooltip title={label}>
      <button
        type="button"
        className="color-mode-toggle"
        onClick={toggleColorMode}
        aria-label={label}
      >
        {/* Keyed so the icon remounts and replays its turn-in on each toggle */}
        <Icon key={mode} fontSize="inherit" />
      </button>
    </Tooltip>
  );
}

export default ColorModeToggle;
