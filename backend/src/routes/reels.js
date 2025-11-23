import express from 'express';
import {
  createReel,
  getReels,
  getReelById,
  deleteReel,
} from '../controllers/reelController.js';
import { authenticate } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';

const router = express.Router();

router.post('/', authenticate, uploadMiddleware, createReel);
router.get('/', getReels);
router.get('/:id', getReelById);
router.delete('/:id', authenticate, deleteReel);

export default router;