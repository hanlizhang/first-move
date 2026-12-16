"use client";

import Image from "next/image";
import { useRef, useState, type KeyboardEvent } from "react";
import { CatMark } from "./kitten";
import { Steps } from "./steps";
import styles from "./brand.module.css";

const scenes = [
  {
    tab: "Start small",
    title: "Just open the notebook.",
    story: "When “finish the whole assignment” feels like too much, pick a smaller first move. Open the notebook. Write the date. That counts.",
    image: "first-moves",
    alt: "First Moves welcome screen with a Start small button",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M4 2h2v2h6v2h8v9h-8v-2H6v9H4zm2 4v5h8v2h4V8h-8V6z" />
      </svg>
    ),
  },
  {
    tab: "Focus gently",
    title: "Give it two minutes.",
    story: "Still staring at a blank page? Set a short timer and write one line. When it rings, you can keep going or call it a day.",
    image: "focus",
    alt: "Focus with a configurable timer set to 25 minutes",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M8 1h8v2H8zM7 5h10v2h2v2h2v10h-2v2h-2v2H7v-2H5v-2H3V9h2V7h2zm0 4H5v10h2v2h10v-2h2V9h-2V7H7zm4 0h2v5h3v2h-5z" fillRule="evenodd" />
      </svg>
    ),
  },
  {
    tab: "Little wins",
    title: "Two minutes still count.",
    story: "It’s easy to forget the things you did manage to do. Save your session and look back at Today. Those two minutes are right there.",
    image: "today",
    alt: "Today showing two minutes of focus and a completed task",
    icon: <Steps />,
  },
  {
    tab: "Your cat",
    title: "A little company helps.",
    story: "After a small win, spend a moment with your cat. Use your points for a toy, roll a ball of yarn, or just sit together.",
    image: "cat",
    alt: "Cat Room with a kitten playing with yarn beside a scratching post",
    icon: <CatMark />,
  },
];

export function Showcase() {
  const [selected, setSelected] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const touch = useRef<{ x: number; y: number } | null>(null);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys: Record<string, number> = {
      ArrowLeft: (index + scenes.length - 1) % scenes.length,
      ArrowRight: (index + 1) % scenes.length,
      Home: 0,
      End: scenes.length - 1,
    };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    const next = keys[event.key];
    setSelected(next);
    tabs.current[next]?.focus();
  }

  return (
    <section id="explore" aria-labelledby="explore-title" className={styles.showcase}>
      <h2 id="explore-title">Small things count, too.</h2>
      <div role="tablist" aria-label="Explore First Move" className={styles.tabs}>
        {scenes.map(({ tab, image, icon }, index) => (
          <button
            key={image}
            ref={node => { tabs.current[index] = node; }}
            type="button"
            role="tab"
            id={`tab-${image}`}
            aria-controls={`scene-${image}`}
            aria-selected={selected === index}
            tabIndex={selected === index ? 0 : -1}
            onClick={() => setSelected(index)}
            onKeyDown={event => navigate(event, index)}
          >
            <span className={styles.tabIcon} aria-hidden="true">{icon}</span>
            {tab}
          </button>
        ))}
      </div>
      <div
        className={styles.panels}
        onTouchStart={({ touches }) => {
          const first = touches[0];
          touch.current = touches.length === 1 ? { x: first.clientX, y: first.clientY } : null;
        }}
        onTouchCancel={() => { touch.current = null; }}
        onTouchEnd={({ changedTouches }) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const dx = changedTouches[0].clientX - start.x;
          const dy = changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > Math.max(52, 1.5 * Math.abs(dy))) {
            setSelected((selected + (dx < 0 ? 1 : -1) + scenes.length) % scenes.length);
          }
        }}
      >
        {scenes.map(({ title, story, image, alt }, index) => (
          <div
            key={image}
            id={`scene-${image}`}
            role="tabpanel"
            aria-labelledby={`tab-${image}`}
            className={styles.panel}
            hidden={selected !== index}
            tabIndex={0}
          >
            <div className={styles.story}>
              <h3>{title}</h3>
              <p>{story}</p>
            </div>
            <figure>
              {selected === index && (
                <Image width={1206} height={2622} src={`/marketing/${image}.webp`} sizes="224px" alt={alt} />
              )}
              <figcaption>First Move on iPhone</figcaption>
            </figure>
          </div>
        ))}
      </div>
    </section>
  );
}
