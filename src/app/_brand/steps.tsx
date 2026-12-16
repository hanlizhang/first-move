import styles from "./brand.module.css";

// The three platforms from Today's PixelStepScene at icon scale.
export function Steps() {
  return (
    <svg className={styles.steps} viewBox="0 0 24 24" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="14" width="8" height="8" fill="#f3b6a2" />
      <rect x="8" y="8" width="8" height="14" fill="#eca668" />
      <rect x="16" y="2" width="8" height="20" fill="#d77b4a" />
      <path d="M1 15h6v2H1zm8-6h6v2H9zm8-6h6v2h-6z" fill="white" opacity=".28" />
    </svg>
  );
}
