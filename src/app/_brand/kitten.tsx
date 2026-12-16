import type { Ref } from "react";
import styles from "./brand.module.css";

// Isolated SVG poses from FirstMoveApp's PixelKitten. Keep the Web App client
// and its session/store out of the static landing page.
const fur = "#b77945";
const furDark = "#7c4a2d";
const furLight = "#e7bd8c";
const ink = "#3f2d24";

function Face({ x, y, happy, eyes }: { x: number; y: number; happy: boolean; eyes?: Ref<SVGPathElement> }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill={furDark} d="M0 12 5 0l8 12zm27 0L35 0l5 12z" />
      <path fill="#e8a4a4" d="M4 9 6 4l4 6zm26 1 4-6 2 5z" />
      <path fill={fur} d="M4 9h32v24H4zM1 15h38v12H1z" />
      <path fill={furLight} d="M10 20h20v13H10z" />
      <path ref={eyes} fill={ink} shapeRendering={eyes ? "crispEdges" : undefined}
        d={happy ? "M9 18h6v2H9zm16 0h6v2h-6z" : "M10 17h4v5h-4zm16 0h4v5h-4z"} />
      <path fill={furDark} d="M18 23h4v3h-4zm-2 4h3v1h-3zm5 0h3v1h-3z" />
      <path stroke={ink} d="M12 26-3 23m15 6-16 2m32-5 15-3m-15 6 16 2" />
    </g>
  );
}

export function CatMark() {
  return (
    <svg viewBox="-5 -1 50 36" aria-hidden="true" width="46" height="34">
      <Face x={0} y={0} happy={false} />
    </svg>
  );
}

export function Kitten({ pose, eyes }: { pose: "sit" | "sleep"; eyes?: Ref<SVGPathElement> }) {
  if (pose === "sleep") {
    return (
      <svg viewBox="24 38 108 56" aria-hidden="true">
        <path fill={furDark} d="M98 82h17V73h3v-4h10v6h-6v12h-2v2H98z" />
        <path fill={fur} d="M48 65h62v25H48zM68 85h12v7H68zm28 0h12v7H96z" />
        <path fill={furLight} d="M57 72h45v18H57z" />
        <Face x={30} y={55} happy />
        <path fill={furDark} d="M54 85h12v7H54zm28 0h12v7H82z" />
        <path fill={fur} d="M68 85h12v7H68zm28 0h12v7H96z" />
        <g fill={ink} fontWeight="900">
          <text x="112" y="57" fontSize="10">z</text>
          <text x="121" y="48" fontSize="8">z</text>
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="56 16 70 79" aria-hidden="true" overflow="visible">
      {/* First Moves welcome marks, kept outside the whiskers. */}
      <path fill="#e6a8a8" d="M49 25h2v2h2v2h-2v-2h-2zM46 35h5v2h-5zM115 25h-2v2h-2v2h2v-2h2zM118 35h-5v2h5z" />
      <path fill={furDark} d="M93 81h17v-4h7v9h-2v2H93z" />
      <path className={styles.tailTip} fill={furDark} shapeRendering="crispEdges" d="M110 80v-8h3v-4h10v6h-6v6z" />
      <path fill={fur} d="M65 49h34v39H65z" />
      <path fill={furLight} d="M71 55h22v33H71z" />
      <Face x={62} y={17} happy={false} eyes={eyes} />
      <path fill={furDark} d="M64 82h8v12h-8zm32 0h8v12h-8z" />
      <path fill={fur} d="M74 82h8v12h-8zm12 0h8v12h-8z" />
    </svg>
  );
}
