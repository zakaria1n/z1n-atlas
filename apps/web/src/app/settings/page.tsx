import { Header } from "@/components/layout/header";
import { ProviderSettings } from "@/features/provider-settings/provider-settings";

export default function SettingsPage() {
  return (
    <div className="shell">
      <Header />
      <main className="interior settings-page">
        <p className="eyebrow">
          <span /> Workspace preferences
        </p>
        <h1>Settings</h1>
        <p className="intro">
          Choose how your atlas connects to an AI provider.
        </p>
        <ProviderSettings />
        <section className="settings-privacy" aria-labelledby="privacy-title">
          <div>
            <p className="eyebrow">Source handling</p>
            <h2 id="privacy-title">Privacy and your project</h2>
          </div>
          <div>
            <p>
              Analysis uses the configured backend. When that backend is remote,
              it receives the selected source files.
            </p>
            <p>
              AI questions and journeys send relevant source excerpts to your
              selected provider once you authorize source sharing under the
              provider above; clear that setting to revoke. With server-managed
              AI, only relevant excerpts leave your backend, to its configured
              provider.
            </p>
            <p>
              Common sensitive paths are excluded, but automatic filters cannot
              find every secret. Review a project before sharing it.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
