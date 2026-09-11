import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  createUrl,
  deleteUrl,
  getAnalytics,
  getUrlById,
  listUrls
} from '../controllers/url.controller.js';

const urlRouter = Router();

urlRouter.route('/').post(asyncHandler(createUrl)).get(asyncHandler(listUrls));
urlRouter.get('/:id/analytics', asyncHandler(getAnalytics));
urlRouter.route('/:id').get(asyncHandler(getUrlById)).delete(asyncHandler(deleteUrl));

export default urlRouter;
