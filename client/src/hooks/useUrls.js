import { useEffect, useState } from 'react';
import { getAnalytics, listUrls } from '../services/urlService.js';

export const useUrlList = (page, limit) => {
  const [state, setState] = useState({ urls: [], pagination: null, isLoading: true, error: '' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setState((current) => ({ ...current, isLoading: true, error: '' }));

    listUrls({ page, limit })
      .then((result) => {
        if (isCurrent) setState({ ...result, isLoading: false, error: '' });
      })
      .catch((error) => {
        if (isCurrent) setState({ urls: [], pagination: null, isLoading: false, error: error.message });
      });

    return () => { isCurrent = false; };
  }, [page, limit, reloadKey]);

  return { ...state, refresh: () => setReloadKey((key) => key + 1) };
};

export const useUrlAnalytics = (id) => {
  const [state, setState] = useState({ analytics: null, isLoading: true, error: '' });

  useEffect(() => {
    let isCurrent = true;
    setState({ analytics: null, isLoading: true, error: '' });

    getAnalytics(id)
      .then((analytics) => {
        if (isCurrent) setState({ analytics, isLoading: false, error: '' });
      })
      .catch((error) => {
        if (isCurrent) setState({ analytics: null, isLoading: false, error: error.message });
      });

    return () => { isCurrent = false; };
  }, [id]);

  return state;
};
