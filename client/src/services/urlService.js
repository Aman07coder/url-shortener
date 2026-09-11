import api from './api.js';

const getErrorMessage = (error) => (
  error.response?.data?.error?.message || error.message || 'Something went wrong. Please try again.'
);

export const createShortUrl = async (payload) => {
  try {
    const { data } = await api.post('/urls', payload);
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

export const listUrls = async ({ page = 1, limit = 10 } = {}) => {
  try {
    const { data } = await api.get('/urls', { params: { page, limit } });
    return { urls: data.data, pagination: data.pagination };
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

export const deleteUrl = async (id) => {
  try {
    await api.delete(`/urls/${id}`);
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

export const getAnalytics = async (id) => {
  try {
    const { data } = await api.get(`/urls/${id}/analytics`);
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};
