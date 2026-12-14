// VAYCAY API Routes
const {
    getDiscoverDestinations
} = require("../services/recommendationService");

const { signup, login } = require("../controllers/authController");

const {
    getTripAiStatus,
    testTripAi,
    generateTripPlan,
    suggestTripDestinations,
    editTripPlan,
    saveGeneratedTrip,
    getMyTrips,
    getMySavedTrips, 
    getSingleTrip,
    removeSavedTrip,
    removeTrip
} = require("../controllers/tripController");

const {
    getProfile,
    updateProfile,
    getFavorites,
    saveFavorite,
    removeFavorite
} = require("../controllers/userController");

const {
    authenticateUser
} = require("../middleware/authMiddleware");

const {
    createProfilePhotoSignature,
    createPostPhotoSignature,
} = require("../controllers/cloudinaryController");
const {
    publishPost,
    getCommunityPosts,
    getMyPosts,
    getSinglePost,
    editPost,
    removePost,
    getPublicProfile
} = require("../controllers/postController");

// Send JSON responses
function sendJson(res, statusCode, data) {
    res.writeHead(statusCode, {
        "Content-Type": "application/json"
    });

    res.end(JSON.stringify(data));
}

// Express-style response adapter
function createResponseAdapter(res) {
    return {
        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            sendJson(res, this.statusCode || 200, data);
        }
    };
}

// GEOAPIFY: SEARCH DESTINATIONS
async function searchDestinations(req, res, requestUrl) {
    try {
        const apiKey = process.env.GEOAPIFY_API_KEY;
        const query = requestUrl.searchParams.get("text")?.trim();

        if (!apiKey) {
            return sendJson(res, 500, {
                success: false,
                message: "Geoapify API key is not configured."
            });
        }

        if (!query || query.length < 2 || query.length > 120) {
            return sendJson(res, 400, {
                success: false,
                message: "Enter at least 2 characters to search."
            });
        }

        const geoUrl = new URL(
            "https://api.geoapify.com/v1/geocode/autocomplete"
        );

        geoUrl.searchParams.set("text", query);
        geoUrl.searchParams.set("format", "json");
        geoUrl.searchParams.set("limit", "8");
        geoUrl.searchParams.set("lang", "en");
        geoUrl.searchParams.set("apiKey", apiKey);

        const geoResponse = await fetch(geoUrl);
        const geoData = await geoResponse.json();

        if (!geoResponse.ok) {
            console.error("Geoapify autocomplete error:", geoData);

            return sendJson(res, 502, {
                success: false,
                message: "Unable to search destinations right now."
            });
        }

        const results = (geoData.results || []).map((place) => ({
            id: place.place_id,
            name: place.name || place.address_line1 || place.formatted,
            country: place.country || "",
            city: place.city || "",
            state: place.state || "",
            formatted: place.formatted || "",
            latitude: place.lat,
            longitude: place.lon,
            type: place.result_type || ""
        }));

        return sendJson(res, 200, {
            success: true,
            results
        });

    } catch (error) {
        console.error("Destination search error:", error);

        return sendJson(res, 502, {
            success: false,
            message: "Destination search failed."
        });
    }
}

// GEOAPIFY: FIND NEARBY ATTRACTIONS
async function searchNearbyPlaces(req, res, requestUrl) {
    try {
        const apiKey = process.env.GEOAPIFY_API_KEY;

        const latitude = Number(requestUrl.searchParams.get("lat"));
        const longitude = Number(requestUrl.searchParams.get("lon"));

        const category =
            requestUrl.searchParams.get("category") || "attractions";

        // Available attraction categories
        const categoryOptions = {
            attractions: "tourism",
            museums: "entertainment.museum",
            beaches: "beach",
            parks: "leisure.park",
            culture: "entertainment.culture"
        };

        // Maximum search distance: 50 kilometers
        const MAX_DISTANCE = 50000;
        const radius = MAX_DISTANCE;

        if (!apiKey) {
            return sendJson(res, 500, {
                success: false,
                message: "Geoapify API key is not configured."
            });
        }

        // Validate coordinates
        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return sendJson(res, 400, {
                success: false,
                message: "A valid latitude and longitude are required."
            });
        }

        // Validate category
        if (!categoryOptions[category]) {
            return sendJson(res, 400, {
                success: false,
                message: "Invalid attraction category."
            });
        }

        // Build Geoapify request
        const geoUrl = new URL(
            "https://api.geoapify.com/v2/places"
        );

        geoUrl.searchParams.set(
            "categories",
            categoryOptions[category]
        );

        geoUrl.searchParams.set(
            "filter",
            `circle:${longitude},${latitude},${radius}`
        );

        geoUrl.searchParams.set(
            "bias",
            `proximity:${longitude},${latitude}`
        );

        geoUrl.searchParams.set("limit", "20");
        geoUrl.searchParams.set("lang", "en");
        geoUrl.searchParams.set("apiKey", apiKey);

        const geoResponse = await fetch(geoUrl);
        const geoData = await geoResponse.json();

        if (!geoResponse.ok) {
            console.error("Geoapify places error:", geoData);

            return sendJson(res, 502, {
                success: false,
                message: "Unable to find nearby attractions."
            });
        }

        // Calculate the actual distance between two coordinates
        function calculateDistance(lat1, lon1, lat2, lon2) {
            const earthRadius = 6371000;

            const toRadians = (degrees) =>
                degrees * Math.PI / 180;

            const dLat = toRadians(lat2 - lat1);
            const dLon = toRadians(lon2 - lon1);

            const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos(toRadians(lat1)) *
                Math.cos(toRadians(lat2)) *
                Math.sin(dLon / 2) ** 2;

            return earthRadius * 2 * Math.atan2(
                Math.sqrt(a),
                Math.sqrt(1 - a)
            );
        }

        // Limit Wikimedia requests to 3 at a time
        function createRequestLimiter(maxConcurrent) {
            let activeRequests = 0;
            const queue = [];

            function runNext() {
                if (
                    activeRequests >= maxConcurrent ||
                    queue.length === 0
                ) {
                    return;
                }

                activeRequests++;

                const { task, resolve, reject } = queue.shift();

                Promise.resolve()
                    .then(task)
                    .then(resolve, reject)
                    .finally(() => {
                        activeRequests--;
                        runNext();
                    });
            }

            return function limitRequest(task) {
                return new Promise((resolve, reject) => {
                    queue.push({ task, resolve, reject });
                    runNext();
                });
            };
        }

        const limitImageRequest = createRequestLimiter(3);

        // Filter results and retrieve matching images
        const results = await Promise.all(
            (geoData.features || [])
                .filter((feature) => {
                    const place = feature.properties || {};

                    if (
                        !place.place_id ||
                        !Number.isFinite(place.lat) ||
                        !Number.isFinite(place.lon)
                    ) {
                        return false;
                    }

                    const distance = calculateDistance(
                        latitude,
                        longitude,
                        place.lat,
                        place.lon
                    );

                    return distance <= MAX_DISTANCE;
                })
                .map(async (feature) => {
                    const place = feature.properties || {};

                    const name =
                        place.name ||
                        place.address_line1 ||
                        "Unnamed place";

                    let image = null;
                    let imageAttribution = null;

                    // Search Wikimedia for a matching attraction image
                    try {
                        const imageUrl = new URL(
                            "https://commons.wikimedia.org/w/api.php"
                        );

                        const searchText = [
                            name,
                            place.city,
                            place.country
                        ].filter(Boolean).join(" ");

                        imageUrl.searchParams.set("action", "query");
                        imageUrl.searchParams.set("generator", "search");
                        imageUrl.searchParams.set("gsrsearch", searchText);
                        imageUrl.searchParams.set("gsrnamespace", "6");
                        imageUrl.searchParams.set("gsrlimit", "20");
                        imageUrl.searchParams.set("prop", "imageinfo");
                        imageUrl.searchParams.set("iiprop", "url|mime|extmetadata");
                        imageUrl.searchParams.set("iiurlwidth", "600");
                        imageUrl.searchParams.set("format", "json");
                        imageUrl.searchParams.set("origin", "*");

                        const imageData = await limitImageRequest(async () => {
                            const imageResponse = await fetch(imageUrl, {
                                headers: {
                                    "User-Agent":
                                        "VAYCAY/1.0 (https://github.com/cfraser-hash/Vaycay)"
                                }
                            });

                            const contentType =
                                imageResponse.headers.get("content-type") || "";

                            if (
                                !imageResponse.ok ||
                                !contentType.includes("application/json")
                            ) {
                                const responseText = await imageResponse.text();

                                console.error(
                                    "WIKIMEDIA HTTP ERROR:",
                                    imageResponse.status,
                                    contentType,
                                    responseText.slice(0, 200)
                                );

                                throw new Error(
                                    `Wikimedia returned HTTP ${imageResponse.status}`
                                );
                            }

                            return await imageResponse.json();
                        });

                        const pages = Object.values(
                            imageData.query?.pages || {}
                        );

                        // Normalize words for image matching
                        function normalizeWords(value) {
                            return value
                                .normalize("NFD")
                                .replace(/[\u0300-\u036f]/g, "")
                                .toLowerCase()
                                .replace(/^file:/, "")
                                .replace(/[_-]/g, " ")
                                .replace(/[^a-z0-9\s]/g, " ")
                                .split(/\s+/)
                                .filter(Boolean);
                        }

                        const ignoredWords = [
                            "the",
                            "of",
                            "and",
                            "a",
                            "an",
                            "de",
                            "du",
                            "la",
                            "le",
                            "des",
                            "in",
                            "at"
                        ];

                        const attractionWords = [
                            ...new Set(
                                normalizeWords(name).filter(
                                    word => !ignoredWords.includes(word)
                                )
                            )
                        ];

                        // Score potential image matches
                        const matchingPages = pages
                            .map((page) => {
                                const imageInfo = page.imageinfo?.[0];

                                if (
                                    !imageInfo ||
                                    !imageInfo.mime?.startsWith("image/") ||
                                    imageInfo.mime === "image/svg+xml"
                                ) {
                                    return null;
                                }

                                const imageTitle = normalizeWords(
                                    page.title || ""
                                );

                                const matchedWords = attractionWords.filter(
                                    word => imageTitle.includes(word)
                                );

                                const score = attractionWords.length > 0
                                    ? matchedWords.length / attractionWords.length
                                    : 0;

                                return {
                                    page,
                                    score
                                };
                            })
                            .filter(Boolean)
                            .filter(item => item.score >= 0.5)
                            .sort((a, b) => b.score - a.score);

                        // Select the best matching image
                        const matchingPage = matchingPages[0]?.page;
                        const imageInfo = matchingPage?.imageinfo?.[0];

                        if (imageInfo) {
                            image =
                                imageInfo.thumburl ||
                                imageInfo.url ||
                                null;

                            imageAttribution =
                                imageInfo.extmetadata?.Artist?.value ||
                                imageInfo.extmetadata?.Credit?.value ||
                                null;
                        }

                        // Detailed image debugging
                        console.log("IMAGE MATCH:", {
                            attraction: name,
                            searchQuery: searchText,
                            candidatesFound: pages.length,
                            reliableMatches: matchingPages.length,
                            selectedImage: matchingPage?.title || null,
                            matchScore: matchingPages[0]?.score || 0,
                            imageUrl: image
                        });

                    } catch (imageError) {
                        console.error(
                            `Image lookup failed for ${name}:`,
                            imageError.message
                        );
                    }


                    // Return attraction information
                    return {
                        id: place.place_id,
                        name,
                        address: place.formatted || "",
                        latitude: place.lat,
                        longitude: place.lon,
                        categories: place.categories || [],
                        distance: calculateDistance(
                            latitude,
                            longitude,
                            place.lat,
                            place.lon
                        ),
                        image,
                        imageAttribution
                    };
                })
        );

        return sendJson(res, 200, {
            success: true,
            results
        });

    } catch (error) {
        console.error("Nearby places error:", error);

        return sendJson(res, 502, {
            success: false,
            message: "Nearby attraction search failed."
        });
    }
}

// HANDLE API REQUESTS
async function handleRoutes(req, res) {
    const requestUrl = new URL(
        req.url,
        "http://localhost"
    );

    const method = req.method;
    const url = requestUrl.pathname;

    let body = "";

    req.on("data", chunk => {
        body += chunk.toString();
    });

    req.on("end", async () => {
        try {
            req.body = body ? JSON.parse(body) : {};

            const response = createResponseAdapter(res);

            // HEALTH CHECK
            if (method === "GET" && url === "/api/health") {
                return sendJson(res, 200, {
                    success: true,
                    message: "VAYCAY backend is running!",
                    status: "Online"
                });
            }
            // TRIP AI STATUS
            if (
                method === "GET" &&
                url === "/api/trips/status"
            ) {
                return await getTripAiStatus(req, response);
            }
            // TEST OPENAI CONNECTION
            if (
                method === "GET" &&
                url === "/api/trips/test-ai"
            ) {
                return await testTripAi(req, response);
            }

            // SUGGEST DESTINATIONS
            if (
                method === "POST" &&
                url === "/api/trips/suggest"
            ) {
                return await suggestTripDestinations(req, response);
            }

            // GENERATE AI TRIP
            if (
                method === "POST" &&
                url === "/api/trips/generate"
            ) {
                return await generateTripPlan(req, response);
            }

            // SAVE GENERATED TRIP
            if (
                method === "POST" &&
                url === "/api/trips"
            ) {
                return authenticateUser(req, response, async () => {
                    await saveGeneratedTrip(req, response);
                });
            }

            // GET MY TRIPS - PROFILE PAGE
            if (
                method === "GET" &&
                url === "/api/trips/me"
            ) {
                return authenticateUser(req, response, async () => {
                    await getMyTrips(req, response);
                });
            }

            // GET SAVED TRIPS - SAVED PAGE
            if (
                method === "GET" &&
                url === "/api/trips/saved"
            ) {
                return authenticateUser(req, response, async () => {
                    await getMySavedTrips(req, response);
                });
            }

            // REMOVE SAVED TRIP
            const savedTripMatch = url.match(
                /^\/api\/trips\/saved\/([^/]+)$/
            );

            if (method === "DELETE" && savedTripMatch) {
                req.params = {
                    id: decodeURIComponent(savedTripMatch[1])
                };

                return authenticateUser(req, response, async () => {
                    await removeSavedTrip(req, response);
                });
            }

            // INDIVIDUAL TRIP ROUTES
            const tripMatch = url.match(
                /^\/api\/trips\/([a-fA-F0-9]{24})$/
            );

            if (tripMatch) {
                req.params = {
                    id: tripMatch[1]
                };

                // GET COMPLETE ITINERARY
                if (method === "GET") {
                    return authenticateUser(req, response, async () => {
                        await getSingleTrip(req, response);
                    });
                }

                // PERMANENTLY DELETE TRIP
                if (method === "DELETE") {
                    return authenticateUser(req, response, async () => {
                        await removeTrip(req, response);
                    });
                }
            }

            // EDIT AI TRIP
            if (
                method === "POST" &&
                url === "/api/trips/edit"
            ) {
                return await editTripPlan(req, response);
            }
            // API INFORMATION 
            if (method === "GET" && url === "/api") {
                return sendJson(res, 200, {
                    success: true,
                    message: "Welcome to the VAYCAY API!",
                    endpoints: [
                        "GET /api/health",
                        "POST /api/auth/signup",
                        "POST /api/auth/login",
                        "GET /api/users/profile",
                        "PUT /api/users/profile",
                        "POST /api/users/profile-photo/sign",
                        "GET /api/places/discover",
                        "GET /api/places/autocomplete?text=Paris",
                        "GET /api/places/nearby?lat=48.8584&lon=2.2945&category=attractions",
                        "GET /api/users/favorites",
                        "POST /api/users/favorites",
                        "DELETE /api/users/favorites/:favoriteId",
                        "POST /api/posts/upload/sign",
                        "POST /api/posts",
                        "GET /api/posts",
                        "GET /api/posts/me",
                        "GET /api/posts/:id",
                        "PUT /api/posts/:id",
                        "DELETE /api/posts/:id",
                        "GET /api/trips/status",
                        "GET /api/trips/test-ai",
                        "POST /api/trips/suggest",
                        "POST /api/trips/generate",
                        "POST /api/trips/edit",
                        "POST /api/trips",
                        "GET /api/trips/me",
                        "GET /api/trips/saved",
                        "GET /api/trips/:id",
                        "DELETE /api/trips/saved/:id",
                        "DELETE /api/trips/:id"

                    ]
                });
            }
            // DYNAMIC DISCOVER DESTINATIONS
            if (
                method === "GET" &&
                url === "/api/places/discover"
            ) {
                try {
                    const destinations = await getDiscoverDestinations();

                    return response.status(200).json({
                        success: true,
                        count: destinations.length,
                        results: destinations
                    });

                } catch (error) {
                    console.error("Discover endpoint error:", error.message);

                    return response.status(500).json({
                        success: false,
                        message: "Unable to load recommended destinations."
                    });
                }
            }

            // GEOAPIFY DESTINATION AUTOCOMPLETE
            if (
                method === "GET" &&
                url === "/api/places/autocomplete"
            ) {
                return await searchDestinations(
                    req,
                    res,
                    requestUrl
                );
            }
            

            // GEOAPIFY NEARBY ATTRACTIONS
            if (
                method === "GET" &&
                url === "/api/places/nearby"
            ) {
                return await searchNearbyPlaces(
                    req,
                    res,
                    requestUrl
                );
            }

            // CREATE PROFILE PHOTO UPLOAD SIGNATURE
            if (
                method === "POST" &&
                url === "/api/users/profile-photo/sign"
            ) {
                return authenticateUser(req, response, async () => {
                    await createProfilePhotoSignature(req, response);
                });
            }

            // SIGNUP
            if (method === "POST" && url === "/api/auth/signup") {
                return await signup(req, response);
            }

            // LOGIN
            if (method === "POST" && url === "/api/auth/login") {
                return await login(req, response);
            }

            // GET USER PROFILE
            if (method === "GET" && url === "/api/users/profile") {
                return authenticateUser(req, response, async () => {
                    await getProfile(req, response);
                });
            }
            // GET USER FAVORITES
            if (
                method === "GET" &&
                url === "/api/users/favorites"
            ) {
                return authenticateUser(req, response, async () => {
                    await getFavorites(req, response);
                });
            }

            // SAVE USER FAVORITE
            if (
                method === "POST" &&
                url === "/api/users/favorites"
            ) {
                return authenticateUser(req, response, async () => {
                    await saveFavorite(req, response);
                });
            }

            // REMOVE USER FAVORITE
            const favoriteMatch = url.match(
                /^\/api\/users\/favorites\/([^/]+)$/
            );

            if (method === "DELETE" && favoriteMatch) {
                req.params = {
                    favoriteId: decodeURIComponent(favoriteMatch[1])
                };

                return authenticateUser(req, response, async () => {
                    await removeFavorite(req, response);
                });
            }

            // UPDATE USER PROFILE
            if (method === "PUT" && url === "/api/users/profile") {
                return authenticateUser(req, response, async () => {
                    await updateProfile(req, response);
                });
            }

            // CREATE POST IMAGE UPLOAD SIGNATURE
            if (
                method === "POST" &&
                url === "/api/posts/upload/sign"
            ) {
                return authenticateUser(req, response, async () => {
                    await createPostPhotoSignature(req, response);
                });
            }

            // CREATE POST
            if (
                method === "POST" &&
                url === "/api/posts"
            ) {
                return authenticateUser(req, response, async () => {
                    await publishPost(req, response);
                });
            }

            // GET COMMUNITY POSTS
            if (
                method === "GET" &&
                url === "/api/posts"
            ) {
                return authenticateUser(req, response, async () => {
                    await getCommunityPosts(req, response);
                });
            }

            // GET MY POSTS
            if (
                method === "GET" &&
                url === "/api/posts/me"
            ) {
                return authenticateUser(req, response, async () => {
                    await getMyPosts(req, response);
                });
            }

            // INDIVIDUAL POST ROUTES
            const postMatch = url.match(
                /^\/api\/posts\/([^/]+)$/
            );

            if (postMatch) {
                req.params = {
                    postId: decodeURIComponent(postMatch[1])
                };

                // GET INDIVIDUAL POST
                if (method === "GET") {
                    return authenticateUser(req, response, async () => {
                        await getSinglePost(req, response);
                    });
                }

                // UPDATE POST
                if (method === "PUT") {
                    return authenticateUser(req, response, async () => {
                        await editPost(req, response);
                    });
                }

                // DELETE POST
                if (method === "DELETE") {
                    return authenticateUser(req, response, async () => {
                        await removePost(req, response);
                    });
                }
            }

            // GET ANOTHER USER'S PUBLIC PROFILE
            const publicProfileMatch = url.match(
                /^\/api\/users\/([^/]+)\/public-profile$/
            );

            if (method === "GET" && publicProfileMatch) {
                req.params = {
                    userId: decodeURIComponent(publicProfileMatch[1])
                };

                return authenticateUser(req, response, async () => {
                    await getPublicProfile(req, response);
                });
            }

            // UNKNOWN ROUTE
            return sendJson(res, 404, {
                success: false,
                message: "API endpoint not found."
            });

        } catch (error) {
            console.error("Route error:", error);

            if (!res.writableEnded) {
                return sendJson(res, 400, {
                    success: false,
                    message: "Invalid request."
                });
            }
        }
    });
}

module.exports = handleRoutes;
