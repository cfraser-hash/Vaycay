// VAYCAY Post Model

const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");

// Access the posts collection
function getPostsCollection() {
    return getDB().collection("posts");
}

// Create a new post
async function createPost({
    userId,
    caption,
    location = "",
    imageUrl,
    imagePublicId,
    visibility = "private"
}) {
    const posts = getPostsCollection();

    const newPost = {
        user: new ObjectId(userId),
        trip: null,
        caption: caption.trim(),
        location: location.trim(),
        media_urls: [imageUrl],
        media_public_ids: [imagePublicId],
        visibility: visibility === "public" ? "public" : "private",
        likes: [],
        created_at: new Date(),
        updated_at: new Date()
    };

    const result = await posts.insertOne(newPost);

    return {
        ...newPost,
        _id: result.insertedId
    };
}

// Retrieve public posts for the community feed
async function getAllPosts() {
    const posts = getPostsCollection();

    return await posts
        .find({ visibility: "public" })
        .sort({ created_at: -1 })
        .limit(50)
        .toArray();
}

// Retrieve posts belonging to the authenticated user
async function getPostsByUser(userId) {
    const posts = getPostsCollection();

    return await posts
        .find({
            user: new ObjectId(userId)
        })
        .sort({ created_at: -1 })
        .toArray();
}

// Retrieve an individual post if the viewer has access
async function getPostById(postId, viewerId) {
    if (!ObjectId.isValid(postId)) {
        return null;
    }

    const posts = getPostsCollection();

    const accessConditions = [
        { visibility: "public" }
    ];

    if (viewerId && ObjectId.isValid(viewerId)) {
        accessConditions.push({
            user: new ObjectId(viewerId)
        });
    }

    return await posts.findOne({
        _id: new ObjectId(postId),
        $or: accessConditions
    });
}

// Update a post owned by the authenticated user
async function updatePost(postId, userId, updates) {
    if (!ObjectId.isValid(postId)) {
        return null;
    }

    const posts = getPostsCollection();

    const allowedUpdates = {
        updated_at: new Date()
    };

    if (typeof updates.caption === "string") {
        allowedUpdates.caption = updates.caption.trim();
    }

    if (typeof updates.location === "string") {
        allowedUpdates.location = updates.location.trim();
    }

    if (
        updates.visibility === "public" ||
        updates.visibility === "private"
    ) {
        allowedUpdates.visibility = updates.visibility;
    }

    return await posts.findOneAndUpdate(
        {
            _id: new ObjectId(postId),
            user: new ObjectId(userId)
        },
        {
            $set: allowedUpdates
        },
        {
            returnDocument: "after",
            includeResultMetadata: false
        }
    );
}

// Delete a post owned by the authenticated user
async function deletePost(postId, userId) {
    if (
        !ObjectId.isValid(postId) ||
        !ObjectId.isValid(userId)
    ) {
        return null;
    }

    const posts = getPostsCollection();

    return await posts.findOneAndDelete(
        {
            _id: new ObjectId(postId),
            user: new ObjectId(userId)
        },
        {
            includeResultMetadata: false
        }
    )

    const result = await posts.deleteOne({
        _id: new ObjectId(postId),
        user: new ObjectId(userId)
    });

    return result.deletedCount === 1;
}

// Create indexes for efficient post retrieval
async function createPostIndexes() {
    const posts = getPostsCollection();

    await posts.createIndex({
        user: 1,
        created_at: -1
    });

    await posts.createIndex({
        visibility: 1,
        created_at: -1
    });

    console.log("Post indexes created successfully.");
}

module.exports = {
    getPostsCollection,
    createPost,
    getAllPosts,
    getPostsByUser,
    getPostById,
    updatePost,
    deletePost,
    createPostIndexes
};
