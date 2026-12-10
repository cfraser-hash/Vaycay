
const path = require("path");
const { createRequire } = require("module");

const backendPath = path.resolve(
    __dirname,
    "../../../backend"
);

const backendRequire = createRequire(
    path.join(backendPath, "package.json")
);

const { MongoClient } = backendRequire("mongodb");

backendRequire("dotenv").config({
    path: path.join(backendPath, ".env")
});

async function fixTripIndexes() {
    let client;

    try {
        const uri = process.env.MONGODB_URI;
        const dbName = process.env.DB_NAME || "vaycay";

        if (!uri) {
            throw new Error("MONGODB_URI is missing.");
        }

        client = new MongoClient(uri);
        await client.connect();

        const db = client.db(dbName);
        const trips = db.collection("trips");

        console.log("Connected to database:", dbName);

        const indexes = await trips.indexes();

        console.log("Current trip indexes:");
        console.log(indexes);

        const userIndex = indexes.find(
            index =>
                index.name === "user_1" &&
                index.unique === true &&
                Object.keys(index.key).length === 1 &&
                index.key.user === 1
        );

        // Create the compound index first.
        await trips.createIndex({
            user: 1,
            created_at: -1
        });

        if (userIndex) {
            await trips.dropIndex("user_1");

            console.log(
                "Removed incorrect unique user index."
            );
        }

        await trips.createIndex(
            { user: 1 },
            { unique: false }
        );

        console.log("Updated trip indexes:");
        console.log(await trips.indexes());

        console.log("Trip index migration complete!");

    } catch (error) {
        console.error(
            "Migration failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {
        if (client) {
            await client.close();
        }
    }
}

fixTripIndexes();
