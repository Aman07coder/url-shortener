const StatCard = ({ label, value, detail }) => (
  <div className="stat-card">
    <p>{label}</p>
    <strong>{value}</strong>
    {detail && <span>{detail}</span>}
  </div>
);

export default StatCard;
