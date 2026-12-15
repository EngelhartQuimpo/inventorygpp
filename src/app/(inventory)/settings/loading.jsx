export default function SettingsLoading() {
  return (
    <main className="workspace-content" aria-busy="true">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Loading your workspace configuration...</p>
        </div>
      </div>
      <div className="settings-list">
        <section className="surface settings-section">
          <div className="settings-section-title">
            <span className="settings-icon" aria-hidden="true" />
            <div>
              <h2>Loading settings</h2>
              <p>Please wait...</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
