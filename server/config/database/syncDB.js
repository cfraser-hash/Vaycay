// VAYCAY Database Synchronization

const fs = require("fs");
const path = require("path");
const { createRequire } = require("module");
const createIndexes = require("./seedIndexes");

// Resolve dependencies from the backend directory
const backendPath = path.resolve(
    __dirname,
    "../../../backend"
);

const backendRequire = createRequire(
    path.join(backendPath, "package.json")
);

const { MongoClient } = backendRequire("mongodb");
const dotenv = backendRequire("dotenv");

// Load backend environment variables
dotenv.config({
    path: path.join(backendPath, ".env")
});

async function syncDatabase() {

    let client;

    try {

        const mongoUri = process.env.MONGODB_URI;
        const dbName = process.env.DB_NAME || "vaycay";
        const targetCollection = process.argv[2];

        if (!mongoUri) {
            throw new Error(
                "MONGODB_URI is missing from the backend .env file."
            );
        }

        const schemasPath = path.join(
            __dirname,
            "schemas.json"
        );

        if (!fs.existsSync(schemasPath)) {
            throw new Error("schemas.json not found.");
        }

        const schemas = JSON.parse(
            fs.readFileSync(schemasPath, "utf8")
        );

        const selectedSchemas = targetCollection
            ? schemas.filter(
                item => item.collection === targetCollection
            )
            : schemas;

        if (selectedSchemas.length === 0) {
            throw new Error(
                `Collection '${targetCollection}' not found.`
            );
        }

        // Connect using the native MongoDB driver
        client = new MongoClient(mongoUri);

        await client.connect();

        const db = client.db(dbName);

        await db.command({ ping: 1 });

        console.log(
            `Connected to MongoDB database: ${dbName}`
        );

        // Apply collection validators
        for (const item of selectedSchemas) {

            const exists = await db
                .listCollections({
                    name: item.collection
                })
                .hasNext();

            if (exists) {

                await db.command({
                    collMod: item.collection,
                    validator: item.validator,
                    validationLevel: "strict",
                    validationAction: "error"
                });

                console.log(
                    `Updated schema for '${item.collection}'.`
                );

            } else {

                await db.createCollection(
                    item.collection,
                    {
                        validator: item.validator,
                        validationLevel: "strict",
                        validationAction: "error"
                    }
                );

                console.log(
                    `Created collection '${item.collection}'.`
                );
            }
        }

        // Synchronize indexes for selected collections
        await createIndexes(db, targetCollection);

        console.log("Database sync complete!");

    } catch (error) {

        console.error(
            "Database synchronization failed:",
            error.message
        );

        process.exitCode = 1;

    } finally {

        if (client) {
            await client.close();
        }

    }
}

syncDatabase();
