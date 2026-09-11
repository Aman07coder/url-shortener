export const formatDate = (value) => {
  if (!value) return 'Never';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
};

export const getUrlStatus = (url) => {
  if (!url.isActive) return { label: 'Inactive', tone: 'muted' };
  if (url.expiresAt && new Date(url.expiresAt) <= new Date()) return { label: 'Expired', tone: 'warning' };
  return { label: 'Active', tone: 'success' };
};
