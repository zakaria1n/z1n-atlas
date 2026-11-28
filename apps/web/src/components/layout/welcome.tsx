import Image from "next/image";
import Link from "next/link";
import { Header } from "./header";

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
              src="/assets/atlas-map.webp"
              alt=""
              width={1200}
              height={676}
              priority
            />
          </div>
        </section>
        <section className="home-story" aria-labelledby="story-title">
          <div className="story-heading">
            <p className="eyebrow">
              <span aria-hidden="true" /> From source to insight
            </p>
            <h2 id="story-title">
              A clearer path through
              <br />
              unfamiliar code.
            </h2>
            <p>
              Start with a repository. Follow its relationships. Find the source
              behind the answer.
            </p>
          </div>
          <div className="story-grid">
            <article>
              <span className="story-number">01 / MAP</span>
              <div className="story-icon story-icon-map" aria-hidden="true">
                <svg viewBox="0 0 80 80" fill="none">
                  <path d="M13 54 35 38 58 47 69 21M35 38 24 17" />
                  <circle cx="13" cy="54" r="5" />
                  <circle cx="35" cy="38" r="7" />
                  <circle cx="58" cy="47" r="5" />
                  <circle cx="69" cy="21" r="4" />
                  <circle cx="24" cy="17" r="4" />
                </svg>
              </div>
              <h3>See the connections.</h3>
              <p>
                Explore files, functions and routes as a source-backed graph.
              </p>
            </article>
            <article>
              <span className="story-number">02 / FOLLOW</span>
              <div className="story-icon story-icon-route" aria-hidden="true">
                <svg viewBox="0 0 80 80" fill="none">
                  <path d="M15 20h26v20H23v20h42" />
                  <circle cx="15" cy="20" r="5" />
                  <circle cx="41" cy="40" r="5" />
                  <circle cx="65" cy="60" r="5" />
                </svg>
              </div>
              <h3>Follow a feature.</h3>
              <p>
                Trace supported relationships across the code and inspect each
                step.
              </p>
            </article>
            <article>
              <span className="story-number">03 / ASK</span>
              <div className="story-icon story-icon-ask" aria-hidden="true">
                <svg viewBox="0 0 80 80" fill="none">
                  <path d="M17 19h46v32H39L27 62V51H17z" />
                  <path d="M29 31h22M29 40h15" />
                  <circle cx="60" cy="60" r="6" />
                </svg>
              </div>
              <h3>Ask with context.</h3>
              <p>
                Use an optional AI assistant and open the source behind its
                citations.
              </p>
            </article>
          </div>
        </section>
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
