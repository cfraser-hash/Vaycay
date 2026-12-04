// VAYCAY Cloudinary Controller

const cloudinary = require("cloudinary").v2;
const crypto = require("crypto");

// Shared secure image upload signature helper
function generateUploadSignature(userId, photoType, folder) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
        throw new Error("Cloudinary is not configured.");
    }

    const timestamp = Math.floor(Date.now() / 1000);

    const publicId = `${photoType}_${userId}_${crypto.randomUUID()}`;

    const uploadParams = {
        timestamp,
        folder,
        public_id: publicId
    };

    // Protect post images without changing profile photos
    if (photoType === "post") {
        uploadParams.type = "authenticated"
    }
    const signature = cloudinary.utils.api_sign_request(
        uploadParams,
        apiSecret
    );

    return {
        success: true,
        cloudName,
        apiKey,
        timestamp,
        folder,
        publicId,
        signature,
        type: uploadParams.type || "upload",
    };
}

// Generate profile or cover photo upload signature
async function createProfilePhotoSignature(req, res) {
    try {
        const { photoType } = req.body;

        if (photoType !== "profile" && photoType !== "cover") {
            return res.status(400).json({
                success: false,
                message: "Invalid photo type."
            });
        }

        const folder = photoType === "profile"
            ? "vaycay/profile-photos"
            : "vaycay/cover-photos";

        const uploadData = generateUploadSignature(
            req.user.userId,
            photoType,
            folder
        );

        return res.status(200).json(uploadData);

    } catch (error) {
        console.error("Cloudinary profile signature error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to prepare photo upload."
        });
    }
}

// Generate travel post photo upload signature
async function createPostPhotoSignature(req, res) {
    try {
        const uploadData = generateUploadSignature(
            req.user.userId,
            "post",
            "vaycay/posts"
        );

        return res.status(200).json(uploadData);

    } catch (error) {
        console.error("Cloudinary post signature error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to prepare post photo upload."
        });
    }
}

module.exports = {
    createProfilePhotoSignature,
    createPostPhotoSignature
};