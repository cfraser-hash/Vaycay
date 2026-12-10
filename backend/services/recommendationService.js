
const MODEL = process.env.OPENAI_MODEL || "gpt-5.6-luna";

const CACHE_DURATION = 7 * 24 * 60 * 60 * 1000;

let cachedDestinations = [];
let lastUpdated = 0;
let pendingRequest = null;

// Structured AI recommendation schema
const discoverySchema = {
    type: "object",
    additionalProperties: false,
    required: ["destinations"],
    properties: {
        destinations: {
            type: "array",
            items: {
                type: "object",
                additionalProperties: false,
                required: [
                    "name",
                    "country",
                    "category",
                    "description",
                    "seasonalReason"
                ],
                properties: {
                    name: { type: "string" },
                    country: { type: "string" },
                    category: {
                        type: "string",
                        enum: [
                            "Beaches",
                            "Cities",
                            "Adventure",
                            "Nature",
                            "Culture"
                        ]
                    },
                    description: { type: "string" },
                    seasonalReason: { type: "string" }
                }
            }
        }
    }
};

// Extract structured OpenAI output
function extractOutputText(response) {
    for (const item of response.output || []) {
        if (item.type !== "message") continue;

        for (const content of item.content || []) {
            if (content.type === "output_text" && content.text) {
                return content.text;
            }
        }
    }

    throw new Error("No destination recommendations returned.");
}

// Generate seasonal destination recommendations
async function generateRecommendations() {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
        throw new Error("OpenAI API key is missing.");
    }

    const currentDate = new Date();

    const month = currentDate.toLocaleString("en-US", {
        month: "long",
        timeZone: "UTC"
    });

    const year = currentDate.getUTCFullYear();

    const response = await fetch(
        "https://api.openai.com/v1/responses",
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            signal: AbortSignal.timeout(60000),
            body: JSON.stringify({
                model: MODEL,
                store: false,
                instructions: `
                    You are a travel discovery assistant for VAYCAY.

                    Recommend 12 real travel destinations suitable
                    for the current season.

                    Include destinations from different continents
                    and a balanced variety of categories.

                    Prefer identifiable cities, towns, and islands.

                    Provide a short description and explain why
                    each destination is worth visiting this season.

                    Do not invent destinations, tourism rankings,
                    current prices, or confirmed availability.

                    Avoid duplicate destinations.
                `,
                input: JSON.stringify({
                    month,
                    year,
                    destinationCount: 12
                }),
                text: {
                    format: {
                        type: "json_schema",
                        name: "discover_destinations",
                        strict: true,
                        schema: discoverySchema
                    }
                }
            })
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error?.message ||
            "Unable to generate recommendations."
        );
    }

    const result = JSON.parse(extractOutputText(data));

    return result.destinations.slice(0, 12);
}

// Resolve real locations through Geoapify
async function resolveDestination(destination) {
    const apiKey = process.env.GEOAPIFY_API_KEY;

    if (!apiKey) {
        throw new Error("Geoapify API key is missing.");
    }

    const url = new URL(
        "https://api.geoapify.com/v1/geocode/search"
    );

    url.searchParams.set(
        "text",
        `${destination.name}, ${destination.country}`
    );

    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "5");
    url.searchParams.set("lang", "en");
    url.searchParams.set("apiKey", apiKey);

    const response = await fetch(url, {
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        throw new Error("Geoapify destination lookup failed.");
    }

    const data = await response.json();

    const place = data.results?.find(result =>
        result.place_id &&
        Number.isFinite(result.lat) &&
        Number.isFinite(result.lon) &&
        result.country?.toLowerCase() ===
            destination.country.toLowerCase()
    );

    if (!place) return null;

    return {
        ...destination,
        id: place.place_id,
        country: place.country,
        city: place.city || "",
        state: place.state || "",
        formatted: place.formatted || destination.name,
        latitude: place.lat,
        longitude: place.lon,
        type: place.result_type || "",
        image: null,
        imageAttribution: null
    };
}


async function getDestinationImage(destination) {
    try {
        const url = new URL(
            "https://en.wikipedia.org/w/api.php"
        );

        url.searchParams.set("action", "query");
        url.searchParams.set("generator", "search");
        url.searchParams.set(
            "gsrsearch",
            `${destination.name} ${destination.country}`
        );
        url.searchParams.set("gsrnamespace", "0");
        url.searchParams.set("gsrlimit", "3");
        url.searchParams.set("prop", "pageimages|info");
        url.searchParams.set("inprop", "url");
        url.searchParams.set("piprop", "thumbnail");
        url.searchParams.set("pilicense", "free");
        url.searchParams.set("pithumbsize", "1000");
        url.searchParams.set("format", "json");

        const response = await fetch(url, {
            headers: {
                "User-Agent": "VAYCAY/1.0 (Student travel planning application)",
                "Accept": "application/json"
            },
            signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
            throw new Error(
                `Wikipedia returned ${response.status}`
            );
        }

        const data = await response.json();

        const pages = Object.values(
            data.query?.pages || {}
        ).sort((a, b) =>
            (a.index ?? 999) - (b.index ?? 999)
        );

        const normalize = value =>
            value.normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase();

        const page = pages.find(item =>
            item.thumbnail?.source &&
            normalize(item.title).includes(
                normalize(destination.name)
            )
        );

        return {
            image: page?.thumbnail?.source || null,
            imageAttribution: null,
            imageSource: page?.fullurl || null
        };

    } catch (error) {
        console.error(
            `Image lookup failed for ${destination.name}:`,
            error.message
        );

        return {
            image: null,
            imageAttribution: null,
            imageSource: null
        };
    }
}

// Generate and validate the discovery feed
async function refreshDestinations() {
    const recommendations = await generateRecommendations();

    const destinations = [];

    for (const recommendation of recommendations) {
        try {
            const destination = await resolveDestination(
                recommendation
            );

            if (
                destination &&
                !destinations.some(item => item.id === destination.id)
            ) {
                const imageData = await getDestinationImage(destination);

                destinations.push({
                    ...destination,
                    ...imageData
                });
            }
        } catch (error) {
            console.error(
                `Destination lookup failed for ${recommendation.name}:`,
                error.message
            );
        }
    }

    if (destinations.length === 0) {
        throw new Error("No valid destinations were found.");
    }

    cachedDestinations = destinations;
    lastUpdated = Date.now();

    return cachedDestinations;
}

// Return cached recommendations when possible
async function getDiscoverDestinations() {
    const cacheValid =
        cachedDestinations.length > 0 &&
        Date.now() - lastUpdated < CACHE_DURATION;

    if (cacheValid) {
        return cachedDestinations;
    }

    if (!pendingRequest) {
        pendingRequest = refreshDestinations()
            .catch(error => {
                console.error(
                    "Discover refresh failed:",
                    error.message
                );

                if (cachedDestinations.length > 0) {
                    return cachedDestinations;
                }

                throw error;
            })
            .finally(() => {
                pendingRequest = null;
            });
    }

    return pendingRequest;
}

module.exports = {
    getDiscoverDestinations
};
