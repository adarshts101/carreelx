import express from 'express';
import { toggleLike } from '../controllers/likeController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.post('/toggle', authenticate, toggleLike);

export default router;