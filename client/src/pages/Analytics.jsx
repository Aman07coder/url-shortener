import { Link, useParams } from 'react-router-dom';
import Feedback from '../components/Feedback.jsx';
import StatCard from '../components/StatCard.jsx';
import { useUrlAnalytics } from '../hooks/useUrls.js';
import { formatDate } from '../utils/formatUrl.js';

const Analytics = () => {
  const { id } = useParams();
  const { analytics, isLoading, error } = useUrlAnalytics(id);

  if (isLoading) return <main className="page-shell content-page"><div className="loading-state">Loading analytics...</div></main>;
  if (error) return <main className="page-shell content-page"><Feedback>{error}</Feedback><Link className="text-link" to="/dashboard">Back to dashboard -&gt;</Link></main>;

  return <main className="page-shell content-page">
    <Link className="back-link" to="/dashboard">&lt;- Back to dashboard</Link>
    <div className="page-heading analytics-heading"><div><p className="eyebrow">LINK PERFORMANCE</p><h1>Analytics</h1><p>A compact read on this link's journey.</p></div></div>
    <section className="stats-grid" aria-label="Link analytics summary">
      <StatCard label="Total clicks" value={analytics.clickCount} detail="All recorded visits" />
      <StatCard label="Created" value={formatDate(analytics.createdAt)} detail="Origin of this link" />
      <StatCard label="Last clicked" value={formatDate(analytics.lastClickedAt)} detail="Most recent visit" />
      <StatCard label="Expiry" value={analytics.expiresAt ? formatDate(analytics.expiresAt) : 'Never'} detail={analytics.isActive ? 'Currently active' : 'Inactive'} />
    </section>
    <section className="history-section"><div className="section-title"><div><p className="section-kicker">EVENT LOG</p><h2>Click history</h2></div><span>{analytics.clickHistory.length} events</span></div>
      {analytics.clickHistory.length === 0 ? <div className="empty-state small-empty"><p>No clicks have been recorded yet.</p></div> : <div className="history-list">{[...analytics.clickHistory].reverse().map((event, index) => <div className="history-row" key={`${event.timestamp}-${index}`}><strong>{formatDate(event.timestamp)}</strong><span>{event.referrer || 'Direct visit'}</span><small>{event.userAgent || 'User agent unavailable'}</small></div>)}</div>}
    </section>
  </main>;
};

export default Analytics;