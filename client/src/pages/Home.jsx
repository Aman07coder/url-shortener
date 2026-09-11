import { useState } from 'react';
import { Link } from 'react-router-dom';
import Feedback from '../components/Feedback.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { createShortUrl } from '../services/urlService.js';

const Home = () => {
  const [form, setForm] = useState({ originalUrl: '', customAlias: '', expiresAt: '' });
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    setError('');
    setResult(null);
    setCopied(false);

    try {
      const payload = {
        originalUrl: form.originalUrl,
        ...(form.customAlias && { customAlias: form.customAlias }),
        ...(form.expiresAt && { expiresAt: new Date(form.expiresAt).toISOString() })
      };
      setResult(await createShortUrl(payload));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  };

  const copyShortUrl = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.shortUrl);
      setCopied(true);
    } catch {
      setError('Copying is unavailable in this browser. Select the link and copy it manually.');
    }
  };

  return (
    <main className="page-shell home-page">
      <section className="home-intro">
        <StatusBadge label="Make it memorable" tone="accent" />
        <p className="eyebrow">LINK WORKSHOP</p>
        <h1>Short links.<br /><span>More reach.</span></h1>
        <p className="hero-copy">Turn long URLs into small, useful paths that are easy to share and easy to understand.</p>
        <Link className="text-link" to="/dashboard">View your link library <span aria-hidden="true">-&gt;</span></Link>
      </section>

      <section className="form-panel" aria-labelledby="create-heading">
        <div className="section-kicker">01 / CREATE</div>
        <h2 id="create-heading">Give a link<br />a better shape.</h2>
        <form onSubmit={submit} noValidate>
          <label htmlFor="originalUrl">Long URL <span>required</span></label>
          <input id="originalUrl" name="originalUrl" type="url" value={form.originalUrl} onChange={updateField} placeholder="https://example.com/article" required maxLength={2048} />
          <div className="form-grid">
            <div>
              <label htmlFor="customAlias">Custom alias <span>optional</span></label>
              <input id="customAlias" name="customAlias" value={form.customAlias} onChange={updateField} placeholder="my-link" maxLength={32} pattern="[A-Za-z0-9_-]{3,32}" />
            </div>
            <div>
              <label htmlFor="expiresAt">Expires <span>optional</span></label>
              <input id="expiresAt" name="expiresAt" type="datetime-local" value={form.expiresAt} onChange={updateField} />
            </div>
          </div>
          {error && <Feedback>{error}</Feedback>}
          <button className="primary-button" type="submit" disabled={isLoading}>
            {isLoading ? 'Creating link...' : 'Shorten URL'} <span aria-hidden="true">-&gt;</span>
          </button>
        </form>

        {result && (
          <div className="success-panel" role="status">
            <StatusBadge label="Link created" tone="success" />
            <a href={result.shortUrl} target="_blank" rel="noreferrer">{result.shortUrl}</a>
            <button className="secondary-button" type="button" onClick={copyShortUrl}>{copied ? 'Copied' : 'Copy link'}</button>
          </div>
        )}
      </section>
    </main>
  );
};

export default Home;
