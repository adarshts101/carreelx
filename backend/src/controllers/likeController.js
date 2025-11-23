import { prisma } from '../config/database.js';

export const toggleLike = async (req, res) => {
  try {
    const { postId, reelId } = req.body;

    if (!postId && !reelId) {
      return res.status(400).json({ error: 'postId or reelId is required' });
    }

    const whereClause = postId 
      ? { userId_postId: { userId: req.user.id, postId } }
      : { userId_reelId: { userId: req.user.id, reelId } };

    const existingLike = await prisma.like.findUnique({ where: whereClause });

    if (existingLike) {
      // Unlike
      await prisma.like.delete({ where: whereClause });

      // Decrement like count
      if (postId) {
        await prisma.post.update({
          where: { id: postId },
          data: { likeCount: { decrement: 1 } },
        });
      } else {
        await prisma.reel.update({
          where: { id: reelId },
          data: { likeCount: { decrement: 1 } },
        });
      }

      res.json({ message: 'Unliked successfully', isLiked: false });
    } else {
      // Like
      await prisma.like.create({
        data: {
          userId: req.user.id,
          postId: postId || null,
          reelId: reelId || null,
        },
      });

      // Increment like count
      if (postId) {
        await prisma.post.update({
          where: { id: postId },
          data: { likeCount: { increment: 1 } },
        });
      } else {
        await prisma.reel.update({
          where: { id: reelId },
          data: { likeCount: { increment: 1 } },
        });
      }

      res.json({ message: 'Liked successfully', isLiked: true });
    }
  } catch (error) {
    console.error('Toggle like error:', error);
    res.status(500).json({ error: 'Failed to toggle like' });
  }
};