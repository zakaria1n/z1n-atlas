import Image from "next/image";
import Link from "next/link";
import { Header } from "./header";
import { AtlasStory } from "./atlas-story";

export function Welcome() {
  return (
    <div className="shell">
      <Header />
      <main id="main" className="home-main">
        <section className="hero" aria-labelledby="home-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span aria-hidden="true" /> A new perspective
            </p>
            <h1 id="home-title">Understand the shape of your code.</h1>
            <p className="intro">
              Explore the connections in a codebase and find your way from
              questions to evidence.
            </p>
            <Link className="button primary" href="/import">
              Explore a project <span aria-hidden="true">→</span>
            </Link>
            <p className="availability">
              Explore public GitHub repositories or local projects with source
              evidence and an optional AI assistant.
            </p>
          </div>
          <div className="hero-art">
            <Image
              src="/assets/atlas-transparent.webp"
              alt=""
              width={1200}
              height={800}
              priority
            />
          </div>
        </section>
        <AtlasStory />
        <section className="home-finish" aria-labelledby="finish-title">
          <div>
            <p className="eyebrow">
              <span aria-hidden="true" /> Your next discovery
            </p>
            <h2 id="finish-title">
              Every codebase has a story.
              <br />
              Find your way through it.
            </h2>
            <p>
              Bring a public repository or a local project and start exploring.
            </p>
          </div>
          <Link href="/import" className="button home-finish-button">
            Explore a project <span aria-hidden="true">↗</span>
          </Link>
        </section>
      </main>
      <footer className="footer">
        <span>Visualize. Explore. Understand.</span>
        <span>Read-only by design.</span>
      </footer>
    </div>
  );
}
