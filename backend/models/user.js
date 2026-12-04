
// VAYCAY User Model

const { getDB } = require("../config/db");
const { ObjectId } = require("mongodb");

// Get MongoDB users collection
function getUsersCollection() {
    const database = getDB();
    return database.collection("users");
}

// Create database indexes
async function createUserIndexes() {
    const users = getUsersCollection();

    await users.createIndex(
        { email: 1 },
        { unique: true }
    );

    await users.createIndex(
        { username: 1 },
        { unique: true }
    );

    console.log("User indexes created successfully!");
}

// Create a new user
async function createUser(userData) {
    const users = getUsersCollection();

    const newUser = {
        first_name: userData.firstName,
        last_name: userData.lastName,
        username: userData.username,
        email: userData.email,

        // Store hashed password, never plain text
        password: userData.passwordHash,

        // Default profile information
        profilePicture: "",
        shareProfilePicture: false,
        coverPhoto: "",
        bio: "",

        createdAt: new Date(),
        updatedAt: new Date()
    };

    const result = await users.insertOne(newUser);

    return result;
}

// Find user by email
async function findUserByEmail(email) {
    const users = getUsersCollection();

    return await users.findOne({
        email: email.toLowerCase().trim()
    });
}

// Find user by username
async function findUserByUsername(username) {
    const users = getUsersCollection();

    return await users.findOne({
        username: username.toLowerCase().trim()
    });
}

// Find user by ID
async function findUserById(id) {
    const users = getUsersCollection();

    if (!ObjectId.isValid(id)) {
        return null;
    }

    return await users.findOne({
        _id: new ObjectId(id)
    });
}

// Retrieve only publicly shareable user information
async function findPublicUserById(id) {
    if (!ObjectId.isValid(id)) {
        return null;
    }

    const user = await getUsersCollection().findOne(
        {
            _id: new ObjectId(id)
        },
        {
            projection: {
                _id: 1,
                username: 1,
                profilePicture: 1,
                shareProfilePicture: 1
            }
        }
    );

    if (!user) {
        return null;
    }

    return {
        _id: user._id,
        username: user.username,
        profilePicture:
            user.shareProfilePicture === true
                ? user.profilePicture || ""
                : ""
    };
}

module.exports = {
    getUsersCollection,
    createUserIndexes,
    createUser,
    findUserByEmail,
    findUserByUsername,
    findUserById,
    findPublicUserById
};