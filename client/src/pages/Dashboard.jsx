import { useState } from 'react';
import { Link } from 'react-router-dom';
import Feedback from '../components/Feedback.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { deleteUrl } from '../services/urlService.js';
import { useUrlList } from '../hooks/useUrls.js';
import { formatDate, getUrlStatus } from '../utils/formatUrl.js';

const Dashboard = () => {
  const [page, setPage] = useState(1);
  const [deletingId, setDeletingId] = useState('');
  const { urls, pagination, isLoading, error, refresh } = useUrlList(page, 10);

  const removeUrl = async (id) => {
    if (!window.confirm('Delete this short link?')) return;
    setDeletingId(id);
    try {
      await deleteUrl(id);
      if (urls.length === 1 && page > 1) setPage((current) => current - 1);
      else refresh();
    } catch (requestError) {
      window.alert(requestError.message);
    } finally {
      setDeletingId('');
    }
  };

  return (
    <main className="page-shell content-page">
      <div className="page-heading">
        <div><p className="eyebrow">YOUR LIBRARY</p><h1>Dashboard</h1><p>Every link, in one clear place.</p></div>
        <Link className="primary-button compact-button" to="/">Create a link <span aria-hidden="true">+</span></Link>
      </div>
      {error && <Feedback>{error}</Feedback>}
      {isLoading ? <div className="loading-state">Loading your links...</div> : urls.length === 0 ? (
        <div className="empty-state"><h2>Your library is quiet.</h2><p>Create your first short link to see it here.</p><Link className="text-link" to="/">Create a link -&gt;</Link></div>
      ) : (
        <section className="link-list" aria-label="Shortened URLs">
          <div className="list-heading"><span>Link</span><span>Performance</span><span>Created</span><span>Actions</span></div>
          {urls.map((url) => {
            const status = getUrlStatus(url);
            return <article className="link-row" key={url.id}>
              <div className="link-primary"><a className="short-link" href={url.shortUrl} target="_blank" rel="noreferrer">{url.shortUrl.replace(/^https?:\/\//, '')}</a><a className="original-link" href={url.originalUrl} target="_blank" rel="noreferrer">{url.originalUrl}</a><StatusBadge label={status.label} tone={status.tone} /></div>
              <div className="link-clicks"><strong>{url.clickCount}</strong><span>clicks</span></div>
              <div className="link-date"><span>{formatDate(url.createdAt)}</span>{url.expiresAt && <small>Expires {formatDate(url.expiresAt)}</small>}</div>
              <div className="row-actions"><Link to={`/analytics/${url.id}`}>Analytics</Link><button type="button" onClick={() => removeUrl(url.id)} disabled={deletingId === url.id}>{deletingId === url.id ? 'Deleting...' : 'Delete'}</button></div>
            </article>;
          })}
        </section>
      )}
      {pagination && pagination.totalPages > 1 && <div className="pagination"><button type="button" disabled={!pagination.hasPreviousPage} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {pagination.page} of {pagination.totalPages}</span><button type="button" disabled={!pagination.hasNextPage} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </main>
  );
};

export default Dashboard;