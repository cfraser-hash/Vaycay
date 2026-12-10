// VAYCAY Trip Model

const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");

// Access trip collections
function getTripsCollection() {
    return getDB().collection("trips");
}

function getItinerariesCollection() {
    return getDB().collection("itineraries");
}

function getSavedTripsCollection() {
    return getDB().collection("saved_trips");
}

// Save a generated AI trip
async function createTrip({ userId, itinerary }) {
    const trips = getTripsCollection();
    const itineraries = getItinerariesCollection();
    const savedTrips = getSavedTripsCollection();

    const user = new ObjectId(userId);
    const summary = itinerary.tripSummary || {};
    const now = new Date();

    const newTrip = {
        user,
        title: itinerary.title,
        destination: itinerary.destination,
        country: itinerary.country || "",
        startDate: summary.startDate,
        endDate: summary.endDate,
        budget: Number(summary.budgetAmount || 0),
        visibility: "private",
        created_at: now,
        updated_at: now
    };

    const result = await trips.insertOne(newTrip);
    const tripId = result.insertedId;

    try {
        // Store the complete itinerary
        await itineraries.insertOne({
            trip: tripId,
            user,
            title: itinerary.title,
            activities: itinerary.days || [],
            itinerary,
            created_at: now,
            updated_at: now
        });

        // Add the trip to the user's saved trips
        await savedTrips.insertOne({
            user,
            trip: tripId,
            savedAt: now
        });

        return {
            ...newTrip,
            _id: tripId,
            itinerary
        };

    } catch (error) {
        // Clean up if saving fails
        await Promise.allSettled([
            savedTrips.deleteMany({ trip: tripId, user }),
            itineraries.deleteMany({ trip: tripId, user }),
            trips.deleteOne({ _id: tripId, user })
        ]);

        throw error;
    }
}

// Retrieve trips created by the authenticated user
async function getTripsByUser(userId) {
    return await getTripsCollection()
        .find({
            user: new ObjectId(userId)
        })
        .sort({ created_at: -1 })
        .toArray();
}

// Retrieve the user's saved trips
async function getSavedTrips(userId) {
    const user = new ObjectId(userId);

    return await getSavedTripsCollection()
        .aggregate([
            {
                $match: { user }
            },
            {
                $sort: { savedAt: -1 }
            },
            {
                $lookup: {
                    from: "trips",
                    localField: "trip",
                    foreignField: "_id",
                    as: "tripDetails"
                }
            },
            {
                $unwind: "$tripDetails"
            },
            {
                $match: {
                    "tripDetails.user": user
                }
            },
            {
                $replaceRoot: {
                    newRoot: "$tripDetails"
                }
            }
        ])
        .toArray();
}

// Retrieve a trip and its complete itinerary
async function getTripById(tripId, userId) {
    if (!ObjectId.isValid(tripId)) {
        return null;
    }

    const id = new ObjectId(tripId);
    const user = new ObjectId(userId);

    const trip = await getTripsCollection().findOne({
        _id: id,
        user
    });

    if (!trip) {
        return null;
    }

    const itinerary = await getItinerariesCollection().findOne({
        trip: id,
        user
    });

    return {
        ...trip,
        itinerary: itinerary?.itinerary || null
    };
}

// Remove a trip from the Saved page
async function unsaveTrip(tripId, userId) {
    if (!ObjectId.isValid(tripId)) {
        return false;
    }

    const result = await getSavedTripsCollection().deleteOne({
        trip: new ObjectId(tripId),
        user: new ObjectId(userId)
    });

    return result.deletedCount > 0;
}

// Permanently delete a trip owned by the user
async function deleteTrip(tripId, userId) {
    if (!ObjectId.isValid(tripId)) {
        return false;
    }

    const id = new ObjectId(tripId);
    const user = new ObjectId(userId);

    const trip = await getTripsCollection().findOne({
        _id: id,
        user
    });

    if (!trip) {
        return false;
    }

    await getSavedTripsCollection().deleteMany({
        trip: id,
        user
    });

    await getItinerariesCollection().deleteMany({
        trip: id,
        user
    });

    const result = await getTripsCollection().deleteOne({
        _id: id,
        user
    });

    return result.deletedCount > 0;
}

module.exports = {
    createTrip,
    getTripsByUser,
    getSavedTrips,
    getTripById,
    unsaveTrip,
    deleteTrip
};
