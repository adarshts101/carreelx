import express from 'express';
import {
  getStats,
  getAllUsers,
  toggleBanUser,
  getAllPosts,
  getAllReels,
} from '../controllers/adminController.js';
import { authenticate } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/roleCheck.js';

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get('/stats', getStats);
router.get('/users', getAllUsers);
router.patch('/users/:userId/ban', toggleBanUser);
router.get('/posts', getAllPosts);
router.get('/reels', getAllReels);

export default router;