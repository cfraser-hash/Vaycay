const {
    getTripServiceStatus,
    testOpenAIConnection,
    generateTrip,
    suggestDestinations,
    editTrip
} = require("../services/tripPlanningService");

const {
    createTrip,
    getTripsByUser,
    getSavedTrips,
    getTripById,
    unsaveTrip,
    deleteTrip
} = require("../models/trip");

async function getTripAiStatus(req, res) {
    const status = getTripServiceStatus();

    return res.status(200).json({
        success: true,
        ...status
    });
}

async function testTripAi(req, res) {
    try {
        const result = await testOpenAIConnection();

        return res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
}

async function generateTripPlan(req, res) {
    try {
        const result = await generateTrip(req.body);

        return res.status(200).json({
            success: true,
            trip: result
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
}

async function suggestTripDestinations(req, res) {
    try {
        const result = await suggestDestinations(req.body);

        return res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
}

async function editTripPlan(req, res) {
    try {
        const result = await editTrip(req.body);

        return res.status(200).json({
            success: true,
            trip: result
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.message
        });
    }
}


// Save a generated AI trip
async function saveGeneratedTrip(req, res) {
    try {
        const userId = req.user.userId;
        const { itinerary } = req.body || {};

        // Validate required itinerary fields
        if (
            !itinerary ||
            typeof itinerary.title !== "string" ||
            !itinerary.title.trim() ||
            typeof itinerary.destination !== "string" ||
            !itinerary.destination.trim() ||
            !itinerary.tripSummary ||
            !Array.isArray(itinerary.days) ||
            itinerary.days.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid generated itinerary is required."
            });
        }

        const { startDate, endDate, budgetAmount } =
            itinerary.tripSummary;

        if (
            typeof startDate !== "string" ||
            typeof endDate !== "string" ||
            !Number.isFinite(Date.parse(startDate)) ||
            !Number.isFinite(Date.parse(endDate)) ||
            Date.parse(endDate) < Date.parse(startDate)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid trip dates are required."
            });
        }

        if (
            typeof budgetAmount !== "number" ||
            !Number.isFinite(budgetAmount) ||
            budgetAmount < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid trip budget is required."
            });
        }

        const trip = await createTrip({
            userId,
            itinerary
        });

        return res.status(201).json({
            success: true,
            message: "Trip saved successfully.",
            trip
        });

    } catch (error) {
        console.error("Save trip error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to save trip."
        });
    }
}

// Retrieve trips for the Profile page
async function getMyTrips(req, res) {
    try {
        const trips = await getTripsByUser(
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            trips
        });

    } catch (error) {
        console.error("Get my trips error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve trips."
        });
    }
}

// Retrieve trips for the Saved page
async function getMySavedTrips(req, res) {
    try {
        const trips = await getSavedTrips(
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            trips
        });

    } catch (error) {
        console.error("Get saved trips error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve saved trips."
        });
    }
}

// Retrieve a complete saved itinerary
async function getSingleTrip(req, res) {
    try {
        const trip = await getTripById(
            req.params.id,
            req.user.userId
        );

        if (!trip) {
            return res.status(404).json({
                success: false,
                message: "Trip not found."
            });
        }

        return res.status(200).json({
            success: true,
            trip
        });

    } catch (error) {
        console.error("Get trip error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve trip."
        });
    }
}

// Remove a trip from the Saved page
async function removeSavedTrip(req, res) {
    try {
        const removed = await unsaveTrip(
            req.params.id,
            req.user.userId
        );

        if (!removed) {
            return res.status(404).json({
                success: false,
                message: "Saved trip not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Trip removed from saved trips."
        });

    } catch (error) {
        console.error("Unsave trip error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to remove saved trip."
        });
    }
}

// Permanently delete a trip
async function removeTrip(req, res) {
    try {
        const removed = await deleteTrip(
            req.params.id,
            req.user.userId
        );

        if (!removed) {
            return res.status(404).json({
                success: false,
                message: "Trip not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Trip deleted successfully."
        });

    } catch (error) {
        console.error("Delete trip error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to delete trip."
        });
    }
}

module.exports = {
    // Existing AI functions
    getTripAiStatus,
    testTripAi,
    generateTripPlan,
    suggestTripDestinations,
    editTripPlan,

    // Trip storage functions
    saveGeneratedTrip,
    getMyTrips,
    getMySavedTrips,
    getSingleTrip,
    removeSavedTrip,
    removeTrip
};