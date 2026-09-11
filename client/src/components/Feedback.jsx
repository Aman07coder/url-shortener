const Feedback = ({ tone = 'error', children }) => (
  <div className={`feedback feedback-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
    {children}
  </div>
);

export default Feedback;
