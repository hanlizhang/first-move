"use client";

import { useEffect, useRef } from "react";
import { Kitten } from "./kitten";
import styles from "./brand.module.css";

// One sprite pixel per axis. A smaller release threshold keeps the gaze
// steady when the pointer hovers near a boundary between directions.
function direction(value: number, previous: number) {
  const threshold = Math.sign(value) === previous ? 0.38 : 0.55;
  return Math.abs(value) > threshold ? Math.sign(value) : 0;
}

export function Companion() {
  const eyes = useRef<SVGPathElement>(null);

  useEffect(() => {
    const pupils = eyes.current;
    const cat = pupils?.ownerSVGElement;
    if (!pupils || !cat) return;

    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;
    let restTimer = 0;
    let x = 0;
    let y = 0;

    const look = (nextX: number, nextY: number) => {
      if (nextX === x && nextY === y) return;
      x = nextX;
      y = nextY;
      if (x || y) pupils.setAttribute("transform", `translate(${x} ${y})`);
      else pupils.removeAttribute("transform");
    };

    const reset = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(restTimer);
      look(0, 0);
    };

    const settle = () => {
      // Return from a diagonal in two small, pixel-aligned steps.
      if (x && y) look(x, 0);
      restTimer = window.setTimeout(reset, 120);
    };

    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return reset();
      window.clearTimeout(restTimer);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = cat.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > innerHeight) return reset();
        // Center of the resting eyes in the kitten's 70 × 79 viewBox.
        const dx = event.clientX - rect.left - rect.width * 26 / 70;
        const dy = event.clientY - rect.top - rect.height * 20.5 / 79;
        const distance = Math.max(100, Math.hypot(dx, dy));
        look(direction(dx / distance, x), direction(dy / distance, y));
        if (x || y) restTimer = window.setTimeout(settle, 1250);
      });
    };

    function stop() {
      window.removeEventListener("pointermove", follow);
      document.documentElement.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
      reset();
    }

    function sync() {
      if (!motion.matches) return stop();
      window.addEventListener("pointermove", follow, { passive: true });
      document.documentElement.addEventListener("pointerleave", reset);
      window.addEventListener("blur", reset);
    }

    sync();
    motion.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return (
    <div className={styles.companion} aria-hidden="true">
      <Kitten pose="sit" eyes={eyes} />
    </div>
  );
}
