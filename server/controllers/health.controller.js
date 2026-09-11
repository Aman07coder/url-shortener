import { getServiceStatus } from '../services/url.service.js';

export const getHealth = (request, response) => {
  response.json({
    success: true,
    data: {
      ...getServiceStatus(),
      uptime: process.uptime()
    }
  });
};
