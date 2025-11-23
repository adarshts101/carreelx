import express from 'express';
import { addComment, deleteComment, getComments } from '../controllers/commentController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.post('/', authenticate, addComment);
router.delete('/:id', authenticate, deleteComment);
router.get('/', getComments);

export default router;