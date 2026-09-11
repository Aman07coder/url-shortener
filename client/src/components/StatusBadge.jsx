const StatusBadge = ({ label, tone = 'neutral' }) => (
	<span className={`status-badge status-${tone}`}>{label}</span>
);

export default StatusBadge;
