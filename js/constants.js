// Screen & world dimensions
const SW = 640, SH = 400;
const WW = 3200;          // world width (wraps)
const RADAR_H = 48;       // top scanner bar
const GT = RADAR_H;       // game area top y on canvas
const GH = SH - GT;       // game area height (352)
const GROUND = GH - 46;   // ground baseline in game-area coords (306)
const CEIL = 10;          // ceiling in game-area coords
const SEG_W = 80;         // terrain segment width
const N_TOWERS = 10;

// Colours
const C_GREEN  = '#33ff33';
const C_DKGRN  = '#0b3d0b';
const C_LTGRN  = '#99ff99';
const C_WHITE  = '#ccffcc';
const C_YELLOW = '#ffff44';
const C_ORANGE = '#ff9900';
const C_RED    = '#ff4444';
const C_CYAN   = '#44ffee';
const C_BLACK  = '#000000';
