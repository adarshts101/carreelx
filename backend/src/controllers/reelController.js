import { prisma } from '../config/database.js';
import { uploadToCloudinary } from '../config/cloudinary.js';

export const createReel = async (req, res) => {
  try {
    const { caption, tags } = req.body;
    const videoFile = req.files?.video;

    if (!videoFile) {
      return res.status(400).json({ error: 'Video file is required' });
    }

    const uploadedVideo = await uploadToCloudinary(videoFile, 'carreelx/reels');
    const thumbnailUrl = uploadedVideo.url.replace(/\.[^.]+$/, '.jpg');
    const tagArray = tags ? (typeof tags === 'string' ? tags.split(',').map(t => t.trim()) : tags) : [];

    const reel = await prisma.reel.create({
      data: {
        caption: caption || '',
        videoUrl: uploadedVideo.url,
        thumbnailUrl,
        tags: JSON.stringify(tagArray),
        userId: req.user.id,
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

    const reelResponse = {
      ...reel,
      tags: JSON.parse(reel.tags || '[]'),
    };

    res.status(201).json({ message: 'Reel created successfully', reel: reelResponse });
  } catch (error) {
    console.error('Create reel error:', error);
    res.status(500).json({ error: 'Failed to create reel' });
  }
};

export const getReels = async (req, res) => {
  try {
    const { page = 1, limit = 10, tag, userId } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    if (userId) where.userId = userId;

    const [reels, total] = await Promise.all([
      prisma.reel.findMany({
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
          _count: {
            select: {
              comments: true,
              likes: true,
            },
          },
        },
      }),
      prisma.reel.count({ where }),
    ]);

    let parsedReels = reels.map(reel => ({
      ...reel,
      tags: JSON.parse(reel.tags || '[]'),
    }));

    if (tag) {
      parsedReels = parsedReels.filter(reel => 
        reel.tags.some(t => t.toLowerCase() === tag.toLowerCase())
      );
    }

    let reelsWithLikeStatus = parsedReels;
    if (req.user) {
      const reelIds = parsedReels.map(r => r.id);
      const userLikes = await prisma.like.findMany({
        where: {
          userId: req.user.id,
          reelId: { in: reelIds },
        },
      });
      const likedReelIds = new Set(userLikes.map(l => l.reelId));
      
      reelsWithLikeStatus = parsedReels.map(reel => ({
        ...reel,
        isLiked: likedReelIds.has(reel.id),
        likeCount: reel._count.likes,
        commentCount: reel._count.comments,
      }));
    } else {
      reelsWithLikeStatus = parsedReels.map(reel => ({
        ...reel,
        isLiked: false,
        likeCount: reel._count.likes,
        commentCount: reel._count.comments,
      }));
    }

    res.json({
      reels: reelsWithLikeStatus,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: tag ? reelsWithLikeStatus.length : total,
        pages: Math.ceil((tag ? reelsWithLikeStatus.length : total) / limit),
      },
    });
  } catch (error) {
    console.error('Get reels error:', error);
    res.status(500).json({ error: 'Failed to get reels' });
  }
};

export const getReelById = async (req, res) => {
  try {
    const { id } = req.params;

    const reel = await prisma.reel.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            profilePic: true,
          },
        },
        comments: {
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
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: {
            likes: true,
          },
        },
      },
    });

    if (!reel) {
      return res.status(404).json({ error: 'Reel not found' });
    }

    await prisma.reel.update({
      where: { id },
      data: { views: { increment: 1 } },
    });

    let isLiked = false;
    if (req.user) {
      const like = await prisma.like.findUnique({
        where: {
          userId_reelId: {
            userId: req.user.id,
            reelId: id,
          },
        },
      });
      isLiked = !!like;
    }

    const reelResponse = {
      ...reel,
      tags: JSON.parse(reel.tags || '[]'),
      isLiked,
      likeCount: reel._count.likes,
    };

    res.json({ reel: reelResponse });
  } catch (error) {
    console.error('Get reel error:', error);
    res.status(500).json({ error: 'Failed to get reel' });
  }
};

export const deleteReel = async (req, res) => {
  try {
    const { id } = req.params;

    const reel = await prisma.reel.findUnique({ where: { id } });

    if (!reel) {
      return res.status(404).json({ error: 'Reel not found' });
    }

    if (reel.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Not authorized to delete this reel' });
    }

    await prisma.reel.delete({ where: { id } });

    res.json({ message: 'Reel deleted successfully' });
  } catch (error) {
    console.error('Delete reel error:', error);
    res.status(500).json({ error: 'Failed to delete reel' });
  }
};