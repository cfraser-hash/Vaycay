const {
    getTripServiceStatus,
    testOpenAIConnection,
    generateTrip,
    suggestDestinations,
    editTrip
} = require("../services/tripPlanningService");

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

module.exports = {
    getTripAiStatus,
    testTripAi,
    generateTripPlan,
    suggestTripDestinations,
    editTripPlan
};