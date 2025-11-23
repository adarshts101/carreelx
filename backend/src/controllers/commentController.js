import { prisma } from '../config/database.js';

export const addComment = async (req, res) => {
  try {
    const { text, postId, reelId } = req.body;

    if (!text || (!postId && !reelId)) {
      return res.status(400).json({ error: 'Text and postId/reelId are required' });
    }

    const comment = await prisma.comment.create({
      data: {
        text,
        userId: req.user.id,
        postId: postId || null,
        reelId: reelId || null,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            profilePic: true,
          },
        },
      },
    });

    // Increment comment count
    if (postId) {
      await prisma.post.update({
        where: { id: postId },
        data: { commentCount: { increment: 1 } },
      });
    } else {
      await prisma.reel.update({
        where: { id: reelId },
        data: { commentCount: { increment: 1 } },
      });
    }

    res.status(201).json({ message: 'Comment added successfully', comment });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ error: 'Failed to add comment' });
  }
};

export const deleteComment = async (req, res) => {
  try {
    const { id } = req.params;

    const comment = await prisma.comment.findUnique({ where: { id } });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Not authorized to delete this comment' });
    }

    await prisma.comment.delete({ where: { id } });

    // Decrement comment count
    if (comment.postId) {
      await prisma.post.update({
        where: { id: comment.postId },
        data: { commentCount: { decrement: 1 } },
      });
    } else if (comment.reelId) {
      await prisma.reel.update({
        where: { id: comment.reelId },
        data: { commentCount: { decrement: 1 } },
      });
    }

    res.json({ message: 'Comment deleted successfully' });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ error: 'Failed to delete comment' });
  }
};

export const getComments = async (req, res) => {
  try {
    const { postId, reelId, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    if (!postId && !reelId) {
      return res.status(400).json({ error: 'postId or reelId is required' });
    }

    const where = postId ? { postId } : { reelId };

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              profilePic: true,
            },
          },
        },
      }),
      prisma.comment.count({ where }),
    ]);

    res.json({
      comments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ error: 'Failed to get comments' });
  }
};