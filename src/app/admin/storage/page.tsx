import { validateStorageConfig } from "@/lib/storage";

export default function AdminStoragePage() {
  const validation = validateStorageConfig();

  return (
    <>
      <section className="page-hero">
        <p className="kicker">Storage and CDN</p>
        <h1>Production Asset Storage</h1>
        <p>
          Configure S3-compatible object storage, signed URLs, and CDN delivery for Listening
          audio, question images, imports, exports, and private student recordings.
        </p>
      </section>

      <section className="grid grid-3">
        <article className="metric-card">
          <span>Provider</span>
        <strong>{process.env.STORAGE_PROVIDER || "not_configured"}</strong>
          <p>Production should use S3-compatible storage, Cloudflare R2, or Supabase S3.</p>
        </article>
        <article className="metric-card">
          <span>Status</span>
          <strong>{validation.ok ? "Ready" : "Needs config"}</strong>
          <p>Secrets are checked server-side only and never printed here.</p>
        </article>
        <article className="metric-card">
          <span>CDN</span>
          <strong>{process.env.CDN_BASE_URL ? "Configured" : "Missing"}</strong>
          <p>CDN is recommended for published immutable Listening audio.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Configuration Health</h2>
          <pre>{JSON.stringify(validation, null, 2)}</pre>
        </article>
        <article className="panel">
          <h2>Secure Upload Flow</h2>
          <ol>
            <li>Teacher/admin requests a signed upload URL.</li>
            <li>Browser uploads directly to object storage.</li>
            <li>Platform stores only metadata and object keys.</li>
            <li>Private recordings use signed download URLs.</li>
            <li>Published audio uses CDN/public delivery when approved.</li>
          </ol>
        </article>
      </section>
    </>
  );
}
