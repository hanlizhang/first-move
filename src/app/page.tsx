import type { Metadata } from "next";
import Image from "next/image";
import { StandaloneLaunch } from "./standalone-launch";
import { siteUrl } from "./site-url";
import { Companion } from "./_brand/companion";
import { Kitten } from "./_brand/kitten";
import { Showcase } from "./_brand/showcase";
import { Steps } from "./_brand/steps";
import styles from "./_brand/brand.module.css";

const title = "First Move: Start Small — One small move at a time";
const description = "A gentle way to start, focus and notice little wins, with a pixel cat by your side. Available for iPhone and on the web.";
const socialImage = "/marketing/first-move.png";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: siteUrl,
    title,
    description,
    images: [{ url: socialImage, width: 1200, height: 630, alt: "First Move. Start small. With a pixel cat by your side." }],
  },
  twitter: { card: "summary_large_image", title, description, images: [socialImage] },
};

const appStore = "https://apps.apple.com/app/first-move-start-small/id6816654173";
const webApp = "/app";

const questions = [
  ["What if I don’t know where to start?", "Choose what’s getting in the way. First Move suggests a small action you can try, change, or replace with your own. You can stop after that one thing."],
  ["Do I need an account?", "No. Start as a guest and your progress stays on this device. To sign in on the web, open the Web App and choose Settings, then Sign in to sync."],
  ["Can I switch between iPhone and web?", "Yes. Sign in and set up sync to share tasks, habits and saved focus sessions. Live timers stay on the device where they started. Features vary by platform, and guest data doesn’t merge automatically."],
  ["Does First Move use AI?", "We’re trying two optional AI features on the web first. Sign in to turn your notes into a day plan or check a toothbrush photo for Morning Start. The iOS app has no AI features today. Your feedback will help us decide whether to bring either one to iOS."],
  ["Is First Move free to download?", "Yes. First Move is free to download on iPhone. You can also try it in your browser without installing anything."],
];

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d={diagonal
        ? "M5 2h9v9h-2V5h-1v2H9v2H7v2H5v2H3v-2h2V9h2V7h2V5h2V4H5z"
        : "M1 7h10V5H9V3H7V1h2v2h2v2h2v2h2v2h-2v2h-2v2H9v2H7v-2h2v-2h2V9H1z"} />
    </svg>
  );
}

function Actions() {
  return (
    <div className={styles.actions}>
      <a href={appStore} className={styles.badge}>
        <Image src="/marketing/app-store-badge.svg" width={168} height={56} alt="Download First Move on the App Store" unoptimized />
      </a>
      <a className={styles.try} href={webApp}>Try on Web <Arrow /></a>
    </div>
  );
}

function Wordmark() {
  return (
    <a href="#top" className={styles.logo} aria-label="First Move home">
      <Steps />
      First Move
    </a>
  );
}

export default function Home() {
  return (
    <div id="top" className={styles.page}>
      <StandaloneLaunch />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "MobileApplication",
          name: "First Move: Start Small",
          operatingSystem: "iOS",
          applicationCategory: "ProductivityApplication",
          url: siteUrl,
          downloadUrl: appStore,
          description,
        }) }}
      />
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <header className={`${styles.header} ${styles.wrap} flex items-center justify-between`}>
        <Wordmark />
        <nav aria-label="Main" className="flex items-center">
          <a className="hidden sm:inline-flex" href="#explore">How it works</a>
          <a className="hidden sm:inline-flex" href="#faq">FAQ</a>
          <a className={styles.open} href={webApp}>Open Web App <Arrow diagonal /></a>
        </nav>
      </header>
      <main id="main">
        <section className={`${styles.hero} ${styles.wrap}`} aria-labelledby="intro">
          <Companion />
          <div className={styles.intro}>
            <h1 id="intro">First Move. <span>Start small.</span></h1>
            <p>One tiny step when you’re stuck. A little cat to cheer you on.</p>
            <Actions />
          </div>
        </section>
        <Showcase />
        <section className={`${styles.closing} ${styles.wrap}`} aria-labelledby="closing-title">
          <div className={styles.invite}>
            <Kitten pose="sleep" />
            <h2 id="closing-title">A small start.<br />A softer day.</h2>
            <Actions />
          </div>
          <div id="faq" className={styles.questions}>
            <h2>Good to know</h2>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className={`${styles.footer} ${styles.wrap} flex flex-wrap items-center justify-between`}>
        <span>© 2026 First Move: Start Small</span>
        <nav className="flex" aria-label="Legal and support">
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="/support">Support</a>
        </nav>
      </footer>
    </div>
  );
}
