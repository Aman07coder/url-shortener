import { nanoid } from 'nanoid';
import mongoose from 'mongoose';
import Url from '../models/Url.js';
import { AppError } from '../middleware/errorHandler.js';

const SHORT_CODE_LENGTH = 7;
const MAX_GENERATION_ATTEMPTS = 5;
const MAX_URL_LENGTH = 2048;
const MAX_PAGE_SIZE = 100;
const MAX_SHORT_CODE_LENGTH = 64;
const RESERVED_ALIASES = new Set(['api', 'login', 'register', 'admin', 'health']);

const toUrlResponse = (url, request) => ({
  id: url._id,
  originalUrl: url.originalUrl,
  shortCode: url.shortCode,
  customAlias: url.customAlias || null,
  shortUrl: `${request.protocol}://${request.get('host')}/${url.shortCode}`,
  createdAt: url.createdAt,
  expiresAt: url.expiresAt,
  clickCount: url.clickCount,
  lastClickedAt: url.lastClickedAt,
  isActive: url.isActive
});

const validateOriginalUrl = (originalUrl) => {
  if (typeof originalUrl !== 'string' || originalUrl.length === 0 || originalUrl.length > MAX_URL_LENGTH) {
    throw new AppError(`URL must be a non-empty string no longer than ${MAX_URL_LENGTH} characters`, 400, 'INVALID_URL');
  }

  try {
    const parsedUrl = new URL(originalUrl);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Unsupported protocol');
    }
  } catch {
    throw new AppError('A valid http or https URL is required', 400, 'INVALID_URL');
  }
};

const normalizeAlias = (customAlias) => {
  if (customAlias === undefined || customAlias === null || customAlias === '') {
    return undefined;
  }

  if (typeof customAlias !== 'string' || !/^[a-zA-Z0-9_-]{3,32}$/.test(customAlias)) {
    throw new AppError('Custom aliases must be 3-32 characters using letters, numbers, hyphens, or underscores', 400, 'INVALID_ALIAS');
  }

  const normalizedAlias = customAlias.toLowerCase();
  if (RESERVED_ALIASES.has(normalizedAlias)) {
    throw new AppError('That custom alias is reserved', 400, 'RESERVED_ALIAS');
  }

  return normalizedAlias;
};

const parsePagination = (query) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 10);

  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    throw new AppError(`page must be at least 1 and limit must be between 1 and ${MAX_PAGE_SIZE}`, 400, 'INVALID_PAGINATION');
  }

  return { page, limit, skip: (page - 1) * limit };
};

const validateShortCode = (shortCode) => {
  if (typeof shortCode !== 'string' || shortCode.length === 0 || shortCode.length > MAX_SHORT_CODE_LENGTH || !/^[a-zA-Z0-9_-]+$/.test(shortCode)) {
    throw new AppError('Invalid short code', 400, 'INVALID_SHORT_CODE');
  }
};

const generateShortCode = async () => {
  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt += 1) {
    const shortCode = nanoid(SHORT_CODE_LENGTH);
    const existingUrl = await Url.exists({ shortCode });
    if (!existingUrl) {
      return shortCode;
    }
  }

  throw new AppError('Unable to generate a unique short code', 503, 'SHORT_CODE_UNAVAILABLE');
};

export const getServiceStatus = () => ({
  name: 'url-shortener-api',
  status: 'ready'
});

export const createUrl = async ({ originalUrl, customAlias, expiresAt }, request) => {
  validateOriginalUrl(originalUrl);
  const normalizedAlias = normalizeAlias(customAlias);

  if (expiresAt !== undefined && expiresAt !== null) {
    const parsedExpiry = new Date(expiresAt);
    if (Number.isNaN(parsedExpiry.getTime()) || parsedExpiry <= new Date()) {
      throw new AppError('expiresAt must be a valid future date', 400, 'INVALID_EXPIRY');
    }
    expiresAt = parsedExpiry;
  }

  if (normalizedAlias && await Url.exists({ customAlias: normalizedAlias })) {
    throw new AppError('That custom alias is already in use', 409, 'ALIAS_IN_USE');
  }

  const shortCode = normalizedAlias || await generateShortCode();
  try {
    const url = await Url.create({
      originalUrl: originalUrl.trim(),
      shortCode,
      customAlias: normalizedAlias,
      expiresAt
    });
    return toUrlResponse(url, request);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError('That custom alias is already in use', 409, 'ALIAS_IN_USE');
    }
    throw error;
  }
};

export const listUrls = async (request) => {
  const { page, limit, skip } = parsePagination(request.query);
  const [urls, total] = await Promise.all([
    Url.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
    Url.countDocuments()
  ]);

  return {
    items: urls.map((url) => toUrlResponse(url, request)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1
    }
  };
};

export const getUrlById = async (id, request) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid URL id', 400, 'INVALID_ID');
  }

  const url = await Url.findById(id);
  if (!url) {
    throw new AppError('URL not found', 404, 'URL_NOT_FOUND');
  }

  return toUrlResponse(url, request);
};

export const deleteUrl = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid URL id', 400, 'INVALID_ID');
  }

  const url = await Url.findByIdAndDelete(id);
  if (!url) {
    throw new AppError('URL not found', 404, 'URL_NOT_FOUND');
  }
};

export const redirectToUrl = async (shortCode, request, response) => {
  validateShortCode(shortCode);
  const now = new Date();
  const clickEvent = {
    timestamp: now,
    referrer: request.get('referer') || request.get('referrer') || null,
    userAgent: request.get('user-agent') || null
  };
  const url = await Url.findOneAndUpdate(
    {
      shortCode,
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }]
    },
    {
      $inc: { clickCount: 1 },
      $set: { lastClickedAt: now },
      $push: { clickEvents: { $each: [clickEvent], $slice: -1000 } }
    },
    { new: true }
  );

  if (url) {
    return response.redirect(url.originalUrl);
  }

  const existingUrl = await Url.findOne({ shortCode });
  if (!existingUrl) {
    throw new AppError('Short URL not found', 404, 'SHORT_URL_NOT_FOUND');
  }
  if (!existingUrl.isActive) {
    throw new AppError('Short URL is inactive', 410, 'URL_INACTIVE');
  }
  throw new AppError('Short URL has expired', 410, 'URL_EXPIRED');
};

export const getAnalytics = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid URL id', 400, 'INVALID_ID');
  }

  const url = await Url.findById(id).select('clickCount createdAt expiresAt lastClickedAt clickEvents isActive');
  if (!url) {
    throw new AppError('URL not found', 404, 'URL_NOT_FOUND');
  }

  return {
    id: url._id,
    clickCount: url.clickCount,
    createdAt: url.createdAt,
    lastClickedAt: url.lastClickedAt,
    expiresAt: url.expiresAt,
    isActive: url.isActive,
    clickHistory: url.clickEvents.map((event) => ({
      timestamp: event.timestamp,
      referrer: event.referrer,
      userAgent: event.userAgent
    }))
  };
};
