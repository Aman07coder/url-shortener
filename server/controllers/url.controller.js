import {
  createUrl as createUrlService,
  deleteUrl as deleteUrlService,
  getUrlById as getUrlByIdService,
  getAnalytics as getAnalyticsService,
  listUrls as listUrlsService,
  redirectToUrl
} from '../services/url.service.js';

export const createUrl = async (request, response) => {
  const url = await createUrlService(request.body || {}, request);
  response.status(201).json({ success: true, data: url });
};

export const listUrls = async (request, response) => {
  const result = await listUrlsService(request);
  response.json({ success: true, data: result.items, pagination: result.pagination });
};

export const getUrlById = async (request, response) => {
  const url = await getUrlByIdService(request.params.id, request);
  response.json({ success: true, data: url });
};

export const deleteUrl = async (request, response) => {
  await deleteUrlService(request.params.id);
  response.json({ success: true, data: { message: 'URL deleted' } });
};

export const getAnalytics = async (request, response) => {
  const analytics = await getAnalyticsService(request.params.id);
  response.json({ success: true, data: analytics });
};

export const redirectShortCode = async (request, response) => {
  await redirectToUrl(request.params.shortCode, request, response);
};
