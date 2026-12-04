// VAYCAY Post Controller

const {
    findPublicUserById
} = require("../models/user");

const {
    getDB
} = require("../config/db");

const cloudinary = require("cloudinary").v2;
const { ObjectId } = require("mongodb");

const {
    createPost,
    getAllPosts,
    getPostsByUser,
    getPostById,
    updatePost,
    deletePost
} = require("../models/post");

// Configure Cloudinary
function configureCloudinary() {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
        secure: true
    });
}

// Generate temporary image access for authorized viewers
function formatPost(post) {
    configureCloudinary();

    const mediaUrls = (post.media_public_ids || []).map(
        (publicId, index) => {

            const originalUrl = post.media_urls?.[index] || "";
            const format = originalUrl.split(".").pop();

            return cloudinary.utils.private_download_url(
                publicId,
                format,
                {
                    resource_type: "image",
                    type: "authenticated",
                    expires_at: Math.floor(Date.now() / 1000) + 900
                }
            );
        }
    );

    return {
        id: post._id.toString(),
        userId: post.user.toString(),
        caption: post.caption,
        location: post.location || "",
        mediaUrls,
        visibility: post.visibility || "private",
        likesCount: post.likes?.length || 0,
        createdAt: post.created_at,
        updatedAt: post.updated_at
    };
}

// CREATE POST
async function publishPost(req, res) {
    try {
        const userId = req.user.userId;

        const {
            caption,
            location = "",
            imagePublicId,
            visibility = "private"
        } = req.body;

        // Validate caption
        if (
            typeof caption !== "string" ||
            !caption.trim() ||
            caption.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Caption must contain 1-500 characters."
            });
        }

        // Validate location
        if (
            typeof location !== "string" ||
            location.trim().length > 150
        ) {
            return res.status(400).json({
                success: false,
                message: "Location cannot exceed 150 characters."
            });
        }

        // Validate visibility
        if (!["public", "private"].includes(visibility)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post visibility."
            });
        }

        // Verify that the image belongs to this user
        const expectedPrefix = `post_${userId}_`;

        const validPublicId =
            typeof imagePublicId === "string" &&
            (
                imagePublicId.startsWith(
                    `vaycay/posts/${expectedPrefix}`
                ) ||
                imagePublicId.startsWith(expectedPrefix)
            );

        if (!validPublicId) {
            return res.status(400).json({
                success: false,
                message: "A valid post image is required."
            });
        }

        // Verify the uploaded image with Cloudinary
        configureCloudinary();

        let image;

        try {
            image = await cloudinary.api.resource(
                imagePublicId,
                {
                    resource_type: "image",
                    type: "authenticated"
                }
            );
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: "Unable to verify the uploaded image."
            });
        }

        // Save the post in MongoDB
        const post = await createPost({
            userId,
            caption: caption.trim(),
            location: location.trim(),
            imageUrl: image.secure_url,
            imagePublicId: image.public_id,
            visibility
        });

        return res.status(201).json({
            success: true,
            message: "Post created successfully!",
            post: formatPost(post)
        });

    } catch (error) {
        console.error("Create post error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create post."
        });
    }
}

// GET COMMUNITY FEED
async function getCommunityPosts(req, res) {
    try {
        const posts = (await getAllPosts()).filter(
            post => post.visibility === "public"
        );

        // Retrieve each unique author only once
        const userIds = [
            ...new Set(
                posts.map(post => post.user.toString())
            )
        ];

        const authors = await Promise.all(
            userIds.map(id => findPublicUserById(id))
        );

        const authorMap = new Map(
            authors
                .filter(Boolean)
                .map(author => [
                    author._id.toString(),
                    author
                ])
        );

        const formattedPosts = posts
            .filter(post =>
                authorMap.has(post.user.toString())
            )
            .map(post => {
                const author = authorMap.get(
                    post.user.toString()
                );

                return {
                    ...formatPost(post),
                    author: {
                        id: author._id.toString(),
                        username: author.username,
                        profilePicture: author.profilePicture || ""
                    }
                };
            });

        return res.status(200).json({
            success: true,
            count: formattedPosts.length,
            posts: formattedPosts
        });

    } catch (error) {
        console.error("Get community posts error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve posts."
        });
    }
}

// GET AUTHENTICATED USER'S POSTS
async function getMyPosts(req, res) {
    try {
        const posts = await getPostsByUser(
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            count: posts.length,
            posts: posts.map(formatPost)
        });

    } catch (error) {
        console.error("Get user posts error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve your posts."
        });
    }
}

// GET INDIVIDUAL POST
async function getSinglePost(req, res) {
    try {
        const post = await getPostById(
            req.params.postId,
            req.user.userId
        );

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found."
            });
        }

        return res.status(200).json({
            success: true,
            post: formatPost(post)
        });

    } catch (error) {
        console.error("Get post error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve post."
        });
    }
}

// UPDATE POST
async function editPost(req, res) {
    try {
        const { caption, location, visibility } = req.body;

        const updates = {};

        if (caption !== undefined) {
            if (
                typeof caption !== "string" ||
                !caption.trim() ||
                caption.trim().length > 500
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid caption."
                });
            }

            updates.caption = caption.trim();
        }

        if (location !== undefined) {
            if (
                typeof location !== "string" ||
                location.trim().length > 150
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid location."
                });
            }

            updates.location = location.trim();
        }

        if (visibility !== undefined) {
            if (!["public", "private"].includes(visibility)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid visibility."
                });
            }

            updates.visibility = visibility;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid updates provided."
            });
        }

        const post = await updatePost(
            req.params.postId,
            req.user.userId,
            updates
        );

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Post updated successfully!",
            post: formatPost(post)
        });

    } catch (error) {
        console.error("Update post error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update post."
        });
    }
}

// DELETE POST
async function removePost(req, res) {
    try {
        // Delete the post and retrieve its document
        const deleted = await deletePost(
            req.params.postId,
            req.user.userId
        );

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Post not found."
            });
        }

        // Configure Cloudinary
        configureCloudinary();

        // Retrieve associated image IDs
        const publicIds = deleted.media_public_ids || [];

        let imageCleanupSuccessful = true;

        // Delete associated images from Cloudinary
        for (const publicId of publicIds) {
            try {
                const result = await cloudinary.uploader.destroy(
                    publicId,
                    {
                        resource_type: "image",
                        type: "authenticated",
                        invalidate: true
                    }
                );

                if (
                    result.result === "ok" ||
                    result.result === "not found"
                ) {
                    console.log(
                        "Cloudinary image cleanup complete:",
                        publicId,
                        result.result
                    );
                } else {
                    imageCleanupSuccessful = false;

                    console.error(
                        "Unexpected Cloudinary deletion result:",
                        publicId,
                        result
                    );
                }

            } catch (error) {
                imageCleanupSuccessful = false;

                console.error(
                    "Cloudinary image deletion failed:",
                    publicId,
                    error
                );
            }
        }

        return res.status(200).json({
            success: true,
            imageCleanupSuccessful,
            message: imageCleanupSuccessful
                ? "Post deleted successfully!"
                : "Post deleted, but image cleanup is incomplete."
        });

    } catch (error) {
        console.error("Delete post error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete post."
        });
    }
}

// GET ANOTHER USER'S PUBLIC PROFILE
async function getPublicProfile(req, res) {
    try {
        const { userId } = req.params;

        if (!ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        const user = await findPublicUserById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        // Only retrieve public posts from MongoDB
        const posts = await getDB()
            .collection("posts")
            .find({
                user: new ObjectId(userId),
                visibility: "public"
            })
            .sort({
                created_at: -1
            })
            .toArray();

        // Only expose profiles with public posts
        if (posts.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Public profile unavailable."
            });
        }

        return res.status(200).json({
            success: true,
            profile: {
                id: user._id.toString(),
                username: user.username,
                profilePicture: user.profilePicture || "",
                postsCount: posts.length,
                posts: posts.map(formatPost)
            }
        });

    } catch (error) {
        console.error("Public profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve public profile."
        });
    }
}
module.exports = {
    publishPost,
    getCommunityPosts,
    getMyPosts,
    getSinglePost,
    editPost,
    removePost,
    getPublicProfile
};
