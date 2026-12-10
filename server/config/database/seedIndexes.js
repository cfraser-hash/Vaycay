/**
 * Database Index Seeder — VAYCAY
 */

async function createIndexes(db, targetCollection) {

    const indexes = {
        users: [
            { key: { email: 1 }, unique: true },
            { key: { username: 1 }, unique: true }
        ],

        destinations: [
            { key: { name: 1, country: 1 } },
            { key: { tags: 1 } }
        ],
        trips: [
            { key: { user: 1 }, unique: false },
            { key: { user: 1, created_at: -1 } }
        ],

        itineraries: [
            { key: { user: 1 } },
            { key: { user: 1 } }
        ],

        saved_trips: [
            { key: { user: 1, trip: 1 }, unique: true }
        ],

        posts: [
            { key: { created_at: -1 } },
            { key: { user: 1 } },
            { key: { trip: 1 } },

            // User profile posts
            { key: { user: 1, created_at: -1 } },

            // Public community feed
            { key: { visibility: 1, created_at: -1 } }
        ],

        comments: [
            { key: { post: 1, created_at: 1 } },
            { key: { user: 1 } }
        ],

        likes: [
            { key: { post: 1, user: 1 }, unique: true }
        ],

        follows: [
            {
                key: {
                    followerUserId: 1,
                    followedUserId: 1
                },
                unique: true
            },
            { key: { followedUserId: 1 } }
        ],

        messages: [
            { key: { sender: 1, receiver: 1 } },
            { key: { sent_at: 1 } }
        ]
    };

    for (const [collection, definitions] of Object.entries(indexes)) {

        if (targetCollection && collection !== targetCollection) {
            continue;
        }

        await db.collection(collection).createIndexes(definitions);

        console.log(`Indexes created for '${collection}'.`);
    }

    console.log("Index synchronization complete!");
}

module.exports = createIndexes;
