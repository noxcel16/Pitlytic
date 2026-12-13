import React from "react";

interface CircuitBackgroundProps {
  intensity?: number; // 0 to 100
}

/**
 * Abstract Technical & Circuit Vector Background
 * Pure geometric line art inspired by circuit track apexes and telemetry vectors.
 * Abstracted and non-electric: no silicon chips, pins, solder joints, or circuit components.
 * Solid crisp white vector lines over obsidian backdrop.
 */
export const CircuitBackground: React.FC<CircuitBackgroundProps> = ({ intensity = 100 }) => {
  // Normalize visibility based on user slider (defaults to 100% visible)
  const baseOpacity = Math.max(0.3, Math.min(1.0, (intensity ?? 100) / 100));

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      aria-hidden="true"
      style={{ opacity: baseOpacity }}
    >
      <svg
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
        width="100%"
        height="100%"
      >
        <defs>
          <pattern
            id="abstract-circuit-pattern"
            width="360"
            height="360"
            patternUnits="userSpaceOnUse"
          >
            {/* Primary Abstract Track Sector Geometry (Solid White) */}
            <path
              d="
                M 0 50 L 110 50 L 160 100 L 260 100 L 290 130 L 360 130
                M 50 0 L 50 110 L 100 160 L 100 270 L 130 300 L 130 360
                M 170 0 L 170 60 L 220 110 L 220 200 L 260 240 L 360 240
                M 0 200 L 80 200 L 130 250 L 210 250 L 250 290 L 250 360
                M 360 50 L 300 50 L 260 10 L 260 0
                M 0 320 L 90 320 L 130 360
                M 270 170 L 310 170 L 340 200 L 360 200
                M 360 310 L 290 310 L 260 280 L 260 230
                M 190 360 L 190 300 L 160 270 L 160 200
              "
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Secondary Parallel Flow Lines (Crisp Solid White) */}
            <path
              d="
                M 0 60 L 106 60 L 154 108 L 256 108 L 286 138 L 360 138
                M 60 0 L 60 106 L 108 154 L 108 266 L 138 296 L 138 360
                M 180 0 L 180 56 L 228 104 L 228 194 L 268 234 L 360 234
                M 0 210 L 76 210 L 124 258 L 206 258 L 244 296 L 244 360
                M 360 60 L 304 60 L 268 24 L 268 0
              "
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.0"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Angular Telemetry Chicanes & Chamfers */}
            <path
              d="
                M 140 30 L 155 45 L 205 45 L 220 30
                M 30 140 L 45 155 L 45 205 L 30 220
                M 300 260 L 315 275 L 345 275
                M 215 320 L 230 335 L 230 355
              "
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.2"
              strokeLinecap="square"
            />

            {/* Diagonal Speed Vectors & Sector Hashes */}
            <line x1="80" y1="28" x2="94" y2="42" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="88" y1="28" x2="102" y2="42" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="96" y1="28" x2="110" y2="42" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />

            <line x1="28" y1="80" x2="42" y2="94" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="28" y1="88" x2="42" y2="102" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="28" y1="96" x2="42" y2="110" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />

            {/* Abstract Geometric Sector Rhombuses (Hollow Diamond Vertices) */}
            <polygon points="110,50 115,55 110,60 105,55" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <polygon points="160,100 165,105 160,110 155,105" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <polygon points="260,100 265,105 260,110 255,105" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <polygon points="100,160 105,165 100,170 95,165" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <polygon points="100,270 105,275 100,280 95,275" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <polygon points="220,110 225,115 220,120 215,115" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <polygon points="220,200 225,205 220,210 215,205" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <polygon points="130,250 135,255 130,260 125,255" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <polygon points="210,250 215,255 210,260 205,255" fill="none" stroke="#ffffff" strokeWidth="1.4" />

            {/* Chic Telemetry Crosshairs & Coordinate Markers */}
            <g transform="translate(310, 80)">
              <circle cx="0" cy="0" r="7" fill="none" stroke="#ffffff" strokeWidth="1.2" />
              <line x1="-12" y1="0" x2="12" y2="0" stroke="#ffffff" strokeWidth="1" />
              <line x1="0" y1="-12" x2="0" y2="12" stroke="#ffffff" strokeWidth="1" />
            </g>

            <g transform="translate(60, 300)">
              <circle cx="0" cy="0" r="7" fill="none" stroke="#ffffff" strokeWidth="1.2" />
              <line x1="-11" y1="0" x2="11" y2="0" stroke="#ffffff" strokeWidth="1" />
              <line x1="0" y1="-11" x2="0" y2="11" stroke="#ffffff" strokeWidth="1" />
            </g>

            <g transform="translate(290, 310)">
              <circle cx="0" cy="0" r="5" fill="none" stroke="#ffffff" strokeWidth="1.2" />
              <line x1="-8" y1="0" x2="8" y2="0" stroke="#ffffff" strokeWidth="1" />
              <line x1="0" y1="-8" x2="0" y2="8" stroke="#ffffff" strokeWidth="1" />
            </g>

            {/* Geometric Concentric Sector Arcs */}
            <circle cx="360" cy="0" r="30" fill="none" stroke="#ffffff" strokeWidth="1.0" strokeDasharray="3,3" />
            <circle cx="0" cy="360" r="45" fill="none" stroke="#ffffff" strokeWidth="1.0" strokeDasharray="4,4" />
            <circle cx="360" cy="360" r="40" fill="none" stroke="#ffffff" strokeWidth="1.0" strokeDasharray="3,3" />
          </pattern>
        </defs>

        {/* Seamless full canvas repetition */}
        <rect width="100%" height="100%" fill="url(#abstract-circuit-pattern)" />
      </svg>
    </div>
  );
};
