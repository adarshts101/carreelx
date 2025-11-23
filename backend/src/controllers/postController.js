import { prisma } from '../config/database.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';

export const createPost = async (req, res) => {
  try {
    const { caption, tags } = req.body;
    const files = req.files;

    if (!files || !files.images) {
      return res.status(400).json({ error: 'At least one image is required' });
    }

    const imageFiles = Array.isArray(files.images) ? files.images : [files.images];
    
    const uploadPromises = imageFiles.map(file => 
      uploadToCloudinary(file, 'carreelx/posts')
    );
    
    const uploadedImages = await Promise.all(uploadPromises);
    const imageUrls = uploadedImages.map(img => img.url);

    const tagArray = tags ? (typeof tags === 'string' ? tags.split(',').map(t => t.trim()) : tags) : [];

    const post = await prisma.post.create({
      data: {
        caption: caption || '',
        images: JSON.stringify(imageUrls),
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

    const postResponse = {
      ...post,
      images: JSON.parse(post.images || '[]'),
      tags: JSON.parse(post.tags || '[]'),
    };

    res.status(201).json({ message: 'Post created successfully', post: postResponse });
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({ error: 'Failed to create post' });
  }
};

export const getPosts = async (req, res) => {
  try {
    const { page = 1, limit = 10, tag, userId } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    if (userId) where.userId = userId;

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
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
      prisma.post.count({ where }),
    ]);

    let parsedPosts = posts.map(post => ({
      ...post,
      images: JSON.parse(post.images || '[]'),
      tags: JSON.parse(post.tags || '[]'),
    }));

    if (tag) {
      parsedPosts = parsedPosts.filter(post => 
        post.tags.some(t => t.toLowerCase() === tag.toLowerCase())
      );
    }

    let postsWithLikeStatus = parsedPosts;
    if (req.user) {
      const postIds = parsedPosts.map(p => p.id);
      const userLikes = await prisma.like.findMany({
        where: {
          userId: req.user.id,
          postId: { in: postIds },
        },
      });
      const likedPostIds = new Set(userLikes.map(l => l.postId));
      
      postsWithLikeStatus = parsedPosts.map(post => ({
        ...post,
        isLiked: likedPostIds.has(post.id),
        likeCount: post._count.likes,
        commentCount: post._count.comments,
      }));
    } else {
      postsWithLikeStatus = parsedPosts.map(post => ({
        ...post,
        isLiked: false,
        likeCount: post._count.likes,
        commentCount: post._count.comments,
      }));
    }

    res.json({
      posts: postsWithLikeStatus,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: tag ? postsWithLikeStatus.length : total,
        pages: Math.ceil((tag ? postsWithLikeStatus.length : total) / limit),
      },
    });
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({ error: 'Failed to get posts' });
  }
};

export const getPostById = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await prisma.post.findUnique({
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

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    let isLiked = false;
    if (req.user) {
      const like = await prisma.like.findUnique({
        where: {
          userId_postId: {
            userId: req.user.id,
            postId: id,
          },
        },
      });
      isLiked = !!like;
    }

    const postResponse = {
      ...post,
      images: JSON.parse(post.images || '[]'),
      tags: JSON.parse(post.tags || '[]'),
      isLiked,
      likeCount: post._count.likes,
    };

    res.json({ post: postResponse });
  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({ error: 'Failed to get post' });
  }
};

export const updatePost = async (req, res) => {
  try {
    const { id } = req.params;
    const { caption, tags } = req.body;

    const post = await prisma.post.findUnique({ where: { id } });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.userId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to update this post' });
    }

    const updateData = {};
    if (caption !== undefined) updateData.caption = caption;
    if (tags) {
      const tagArray = typeof tags === 'string' ? tags.split(',').map(t => t.trim()) : tags;
      updateData.tags = JSON.stringify(tagArray);
    }

    const updatedPost = await prisma.post.update({
      where: { id },
      data: updateData,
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

    const postResponse = {
      ...updatedPost,
      images: JSON.parse(updatedPost.images || '[]'),
      tags: JSON.parse(updatedPost.tags || '[]'),
    };

    res.json({ message: 'Post updated successfully', post: postResponse });
  } catch (error) {
    console.error('Update post error:', error);
    res.status(500).json({ error: 'Failed to update post' });
  }
};

export const deletePost = async (req, res) => {
  try {
    const { id } = req.params;

    const post = await prisma.post.findUnique({ where: { id } });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Not authorized to delete this post' });
    }

    try {
      const images = JSON.parse(post.images || '[]');
      for (const imageUrl of images) {
        const publicId = imageUrl.split('/').slice(-2).join('/').split('.')[0];
        await deleteFromCloudinary(publicId);
      }
    } catch (err) {
      console.error('Error deleting images from Cloudinary:', err);
    }

    await prisma.post.delete({ where: { id } });

    res.json({ message: 'Post deleted successfully' });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({ error: 'Failed to delete post' });
  }
};