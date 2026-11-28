export function AtlasStory() {
  return (
    <section className="atlas-story" aria-labelledby="atlas-story-title">
      <div className="atlas-story-intro">
        <p className="eyebrow">
          <span aria-hidden="true" /> From source to insight
        </p>
        <h2 id="atlas-story-title">A codebase, seen differently.</h2>
        <p>
          Move from a collection of files to a clearer picture of how the pieces
          fit together.
        </p>
      </div>
      <div className="atlas-story-body">
        <div className="atlas-story-visual" aria-hidden="true">
          <div className="atlas-visual-caption">
            <span>AN ILLUSTRATIVE EXAMPLE</span>
            <span>01 — 04</span>
          </div>
          <svg className="atlas-diagram" viewBox="0 0 560 480" fill="none">
            <g className="atlas-guides" stroke="#d8e0e8" strokeWidth="1">
              <path d="M40 390 280 250 520 390" />
              <path d="M40 290 280 150 520 290" />
              <path d="M40 190 280 50 520 190" />
            </g>
            <g
              className="atlas-path atlas-path-a"
              stroke="#8ca5d1"
              strokeWidth="2.5"
              strokeDasharray="8 8"
            >
              <path d="M130 139 272 225 424 137" />
              <path d="M272 225 159 328M272 225 410 331" />
            </g>
            <g className="atlas-file">
              <rect
                x="74"
                y="94"
                width="108"
                height="80"
                rx="12"
                fill="#fffdfa"
                stroke="#cad5e3"
              />
              <path
                d="M96 121h31M96 132h56M96 143h43"
                stroke="#a3b5ce"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx="155" cy="153" r="5" fill="#f47f63" />
            </g>
            <g className="atlas-file">
              <rect
                x="372"
                y="92"
                width="108"
                height="80"
                rx="12"
                fill="#fffdfa"
                stroke="#cad5e3"
              />
              <path
                d="M394 119h31M394 130h56M394 141h43"
                stroke="#a3b5ce"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx="453" cy="151" r="5" fill="#2563eb" />
            </g>
            <g className="atlas-node atlas-node-center">
              <rect
                x="223"
                y="188"
                width="100"
                height="75"
                rx="16"
                fill="#f47f63"
              />
              <path
                d="m264 211-12 14 12 14m20-28 12 14-12 14"
                stroke="#fffdfa"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g className="atlas-node atlas-node-left">
              <rect
                x="102"
                y="294"
                width="110"
                height="68"
                rx="15"
                fill="#dceaff"
                stroke="#a8bfe5"
              />
              <path
                d="M128 318h58M128 330h45M128 342h53"
                stroke="#4772b9"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>
            <g className="atlas-node atlas-node-right">
              <rect
                x="354"
                y="294"
                width="110"
                height="68"
                rx="15"
                fill="#dff2e9"
                stroke="#b2d7ca"
              />
              <ellipse
                cx="409"
                cy="314"
                rx="21"
                ry="7"
                stroke="#438a71"
                strokeWidth="3"
              />
              <path
                d="M388 314v22c0 4 9 7 21 7s21-3 21-7v-22M388 325c0 4 9 7 21 7s21-3 21-7"
                stroke="#438a71"
                strokeWidth="3"
              />
            </g>
          </svg>
          <div className="atlas-visual-key">
            <span>
              <i /> Source
            </span>
            <span>
              <i /> Relationships
            </span>
            <span>
              <i /> Evidence
            </span>
          </div>
        </div>
        <div className="atlas-story-steps">
          <article>
            <span>01 / OPEN</span>
            <h3>Begin with the files.</h3>
            <p>
              Open a public GitHub repository or select a local folder. Z1N
              Atlas reads the source without modifying or executing it.
            </p>
          </article>
          <article>
            <span>02 / CONNECT</span>
            <h3>See how the pieces connect.</h3>
            <p>
              Explore a map of the files, functions, routes and data operations
              found in the analyzed code.
            </p>
          </article>
          <article>
            <span>03 / FOLLOW</span>
            <h3>Trace a feature across layers.</h3>
            <p>
              Follow supported relationships from an entry point through the
              application. Uncertain links stay clearly marked.
            </p>
          </article>
          <article>
            <span>04 / UNDERSTAND</span>
            <h3>Ask. Inspect. Understand.</h3>
            <p>
              Ask the optional AI assistant about the project and open the
              source behind its citations.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
