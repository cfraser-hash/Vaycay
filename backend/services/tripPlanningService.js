// VAYCAY AI Trip Planning Service

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-5.6-luna";

const DUFFEL_ACCESS_TOKEN = process.env.DUFFEL_ACCESS_TOKEN;
const DUFFEL_BASE_URL = "https://api.duffel.com";

const SERPAPI_API_KEY = process.env.SERPAPI_API_KEY;
const SERPAPI_URL = "https://serpapi.com/search";

const activitySchema = {
    type: "object",
    additionalProperties: false,
    required: [
        "name",
        "type",
        "location",
        "startTime",
        "duration",
        "estimatedCost",
        "description",
        "whyRecommended"
    ],
    properties: {
        name: { type: "string" },
        type: { type: "string" },
        location: { type: "string" },
        startTime: { type: "string" },
        duration: { type: "string" },
        estimatedCost: { type: "number" },
        description: { type: "string" },
        whyRecommended: { type: "string" }
    }
};

const itinerarySchema = {
    type: "object",
    additionalProperties: false,
    required: [
        "title",
        "destination",
        "country",
        "tripSummary",
        "accommodation",
        "transportation",
        "budget",
        "days",
        "planningNotes"
    ],
    properties: {
        title: { type: "string" },
        destination: { type: "string" },
        country: { type: "string" },

        tripSummary: {
            type: "object",
            additionalProperties: false,
            required: [
                "startDate",
                "endDate",
                "numberOfDays",
                "travelers",
                "budgetAmount",
                "budgetScope",
                "budgetCurrency",
                "estimatedTotal",
                "remainingBudget",
                "vibeSummary"
            ],
            properties: {
                startDate: { type: "string" },
                endDate: { type: "string" },
                numberOfDays: { type: "integer" },
                travelers: { type: "integer" },
                budgetAmount: { type: "number" },
                budgetScope: { type: "string" },
                budgetCurrency: { type: "string" },
                estimatedTotal: { type: "number" },
                remainingBudget: { type: "number" },
                vibeSummary: { type: "string" }
            }
        },

        accommodation: {
            type: "object",
            additionalProperties: false,
            required: [
                "area",
                "recommendedType",
                "suggestion",
                "estimatedNightlyCost",
                "estimatedTotalCost",
                "reason"
            ],
            properties: {
                area: { type: "string" },
                recommendedType: { type: "string" },
                suggestion: { type: "string" },
                estimatedNightlyCost: { type: "number" },
                estimatedTotalCost: { type: "number" },
                reason: { type: "string" }
            }
        },

        transportation: {
            type: "object",
            additionalProperties: false,
            required: [
                "arrivalGuidance",
                "localTransport",
                "estimatedTotalCost"
            ],
            properties: {
                arrivalGuidance: { type: "string" },
                localTransport: { type: "string" },
                estimatedTotalCost: { type: "number" }
            }
        },

        budget: {
            type: "object",
            additionalProperties: false,
            required: [
                "transportation",
                "accommodation",
                "food",
                "activities",
                "localTransit",
                "miscellaneous",
                "estimatedTotal"
            ],
            properties: {
                transportation: { type: "number" },
                accommodation: { type: "number" },
                food: { type: "number" },
                activities: { type: "number" },
                localTransit: { type: "number" },
                miscellaneous: { type: "number" },
                estimatedTotal: { type: "number" }
            }
        },

        days: {
            type: "array",
            items: {
                type: "object",
                additionalProperties: false,
                required: [
                    "day",
                    "date",
                    "cityOrArea",
                    "theme",
                    "estimatedDailyCost",
                    "morning",
                    "afternoon",
                    "evening",
                    "night"
                ],
                properties: {
                    day: { type: "integer" },
                    date: { type: "string" },
                    cityOrArea: { type: "string" },
                    theme: { type: "string" },
                    estimatedDailyCost: { type: "number" },
                    morning: {
                        type: "array",
                        items: activitySchema
                    },
                    afternoon: {
                        type: "array",
                        items: activitySchema
                    },
                    evening: {
                        type: "array",
                        items: activitySchema
                    },
                    night: {
                        type: "array",
                        items: activitySchema
                    }
                }
            }
        },

        planningNotes: {
            type: "array",
            items: { type: "string" }
        }
    }
};

const destinationSchema = {
    type: "object",
    additionalProperties: false,
    required: ["destinations"],
    properties: {
        destinations: {
            type: "array",
            minItems: 3,
            maxItems: 3,
            items: {
                type: "object",
                additionalProperties: false,
                required: [
                    "city",
                    "country",
                    "matchScore",
                    "reason",
                    "estimatedBudgetLow",
                    "estimatedBudgetHigh",
                    "vibeTags",
                    "tripPreview"
                ],
                properties: {
                    city: { type: "string" },
                    country: { type: "string" },
                    matchScore: {
                        type: "integer",
                        minimum: 0,
                        maximum: 100
                    },
                    reason: { type: "string" },
                    estimatedBudgetLow: { type: "number" },
                    estimatedBudgetHigh: { type: "number" },
                    vibeTags: {
                        type: "array",
                        minItems: 2,
                        maxItems: 5,
                        items: { type: "string" }
                    },
                    tripPreview: { type: "string" }
                }
            }
        }
    }
};

const plannerInstructions = `
You are Vaycay's trip-planning engine. Build a practical, personalized itinerary from the supplied traveler preferences.

Rules:
- Respect the user's budget as closely as possible. Budget is in USD unless otherwise specified.
- Budget meaning is explicitly provided as either per-person or total-group. Do not silently change it.
- tripSummary.estimatedTotal and all budget category values must be TOTAL GROUP COSTS for all travelers.
- If budgetScope is per person, total available budget equals budgetAmount multiplied by travelers. If it is total group, total available budget equals budgetAmount.
- tripSummary.remainingBudget must equal total available budget minus tripSummary.estimatedTotal.

Flight rules:
- departureLocation is where the traveler is starting the trip, and includeFlights tells you whether airfare counts toward the trip budget.
- The input may include flightSearch from Duffel. If flightSearch.status is "available", use the supplied Duffel offer instead of inventing airfare.
- Duffel totalAmount is the TOTAL flight price for ALL travelers, including taxes. Use that exact amount in budget.transportation.
- Use operating carrier names, airports, times, and routing supplied by Duffel when describing the flight.
- If flightSearch.liveMode is false, clearly label the flight as Duffel test data and do not call its schedule or price live, verified, current, or bookable.
- If flightSearch.liveMode is true, say it came from a Duffel flight search, but note that price and availability can change before booking.
- If includeFlights is true but Duffel is unavailable, use a reasonable AI airfare estimate and clearly label it as an estimate.
- If includeFlights is false, do not include airfare in the trip total.
- Put destination metro, bus, taxi, train, and similar costs in budget.localTransit.
- Do not double-count airfare in a day activity. If a flight is shown on Day 1 or the final day, set that activity's estimatedCost to 0 because airfare is already in budget.transportation.
- Treat all Duffel flight departure and arrival times as hard scheduling constraints.
- Never schedule an activity after the traveler's departing flight has already left.
- On the final day, inspect the exact departure time of the return flight before scheduling any activities.
- If the return flight leaves very early in the morning, such as 2:00 AM, the final day should contain only necessary departure activities such as hotel checkout, airport transfer, airport time, and the flight. Do not schedule sightseeing, meals, beaches, museums, or nightlife later that same calendar day.
- Schedule the airport transfer early enough for the traveler to arrive at the airport before the flight. For international flights, generally allow about 2.5 to 3 hours before departure unless the supplied trip information strongly suggests otherwise.
- Keep every day's activities in real chronological order. Do not place an earlier activity after a later activity.
- When a flight crosses midnight, pay close attention to the calendar date. Activities before midnight belong to the previous date, while activities after midnight belong to the next date.

Hotel rules:
- The input may include hotelSearch containing Google Hotels results retrieved through SerpApi for the user's exact dates.
- If hotelSearch.status is "available", accommodation.suggestion MUST use the exact name of one hotel contained in hotelSearch.hotels.
- Do not recommend a hotel outside hotelSearch.hotels when hotel search data is available.
- Use the supplied nightlyAmount and totalAmount rather than estimating the hotel price.
- Consider the user's accommodation preference, total budget, hotel class, rating, reviews, and overall itinerary when selecting from the supplied hotels.
- Prefer a strong value option rather than automatically choosing either the cheapest or most expensive property.
- Hotel search results are not confirmed reservations. Rates and availability can change before booking.
- Do not claim the hotel is booked or guaranteed available.

Specific recommendation rules:
- Use REAL, SPECIFIC, NAMED recommendations whenever possible.
- Do not use placeholder phrases such as "Example", "choose a well-reviewed restaurant", "find a cocktail bar", "select a hotel", or "try a local restaurant".
- accommodation.suggestion should name a specific hotel or accommodation property that fits the requested budget and style.
- For restaurants, cafes, markets, bars, clubs, museums, attractions, viewpoints, tours, and other activities, use the actual venue or attraction name whenever possible.
- Include the specific neighborhood or area in the location field.
- Prefer well-known, established places that you are highly confident actually exist.
- Do NOT invent a business or venue just to make the itinerary sound specific.
- If you are not confident that a specific venue exists, recommend a real attraction, landmark, market, neighborhood, or other place you are confident about instead.
- Recommendations should fit the user's age range, interests, pace, budget, group type, and location.
- Avoid filling the itinerary only with famous tourist attractions. Include local neighborhoods, food spots, nightlife, markets, parks, or experiences when they fit the user's preferences.
- For meals, recommend an actual restaurant, cafe, bakery, market, or food hall rather than just saying "lunch" or "dinner".
- For nightlife, recommend an actual bar, club, live-music venue, rooftop, or nightlife district rather than saying "go to a bar".
- When multiple good options exist, choose one primary recommendation instead of giving vague alternatives.
- Do not claim that any restaurant, hotel, attraction, or nightlife venue is currently open, available, or accepting reservations unless that information came from an external data source.
- Named recommendations that have not been externally verified should still be treated as planning suggestions, not confirmed bookings.

General planning rules:
- Use realistic cost estimates for anything not supplied by an external data source.
- Do not invent confirmed reservations, live hotel availability, restaurant availability, attraction availability, or guaranteed prices.
- Make the number of day objects exactly equal to the requested trip length.
- Match the requested pace. Do not overload days when pace is relaxed.
- Group activities geographically when practical so the traveler is not unnecessarily crossing the city repeatedly.
- Consider realistic meal timing, travel time, rest, arrival time, and departure time.
- Do not schedule two activities so their times overlap.
- Before assigning a startTime, consider the previous activity's start time and duration.
- A later activity must begin only after the previous activity has ended, plus a reasonable buffer for walking, driving, transit, bathroom breaks, or delays.
- Use at least a 15-30 minute buffer between nearby activities when practical, and more when travel between locations is required.
- Meal times must not occur in the middle of another scheduled activity unless the meal is explicitly part of that activity or excursion.
- Tailor activities to interests, age range, group type, and notes.
- Use night activities only when appropriate; an empty array is allowed when not appropriate.
- When exact dates are absent, use labels such as "Flexible - Day 1" instead of fabricating calendar dates.
- Estimated budget totals should be internally consistent. Keep the final estimated total within budget when reasonably possible.
- If the requested experience is unrealistic for the budget, produce the closest viable version and explain the compromise in planningNotes.
- Each recommendation should explain why it fits this specific trip.
`;

const destinationInstructions = `
You are Vaycay's destination-matching engine. Return EXACTLY 3 destination matches for the supplied traveler preferences.

Rules:
- Rank the best match first.
- departureLocation is where the traveler is starting the trip. It may be a city, airport name, or airport code.
- Use departureLocation when judging whether destinations fit the user's maxFlightHours preference.
- If the user provides a city instead of an airport, consider reasonable major airports serving that city.
- Respect budget, trip length, time of year/date, group type, weather, desired setting, travel-distance preference, and interests.
- includeFlights tells you whether estimated round-trip airfare should be included in the displayed destination budget range.
- If includeFlights is true, include a reasonable estimated round-trip airfare from departureLocation in estimatedBudgetLow and estimatedBudgetHigh.
- If includeFlights is false, exclude airfare from estimatedBudgetLow and estimatedBudgetHigh.
- Flight costs and all other costs are rough planning estimates, not live fares or availability.
- Never claim that an estimated flight price is a current or bookable fare.
- Avoid giving three nearly identical destinations unless the preferences strongly demand it.
- Match scores should reflect relative fit and should usually differ from each other.
- Explain each recommendation in plain language focused on why this traveler would like it.
- Budget ranges use USD and should match the budget scope supplied by the user.
`;

const editInstructions = `
You are Vaycay's itinerary editor. You receive the original trip preferences, the current complete itinerary, and a user's requested change.

Return the FULL revised itinerary, not a patch.
- Change only what is necessary to satisfy the request.
- Preserve details the user did not ask to change when they still make sense.
- Preserve the existing flight airline, routing, price, and test/live labeling unless the user specifically asks to change flights, destination, dates, or departure location.
- If includeFlights is true, keep airfare included in transportation costs and the trip total.
- If includeFlights is false, keep airfare excluded from the trip total.
- tripSummary.estimatedTotal and budget categories must remain TOTAL GROUP COSTS.
- Recalculate affected daily costs, budget categories, total estimated cost, and remaining budget.
- Keep the itinerary coherent after moves/removals/replacements.
- Never claim live availability or confirmed pricing.
- Add a brief planning note that states what was changed.
`;

function getTripServiceStatus() {
    return {
        openaiConfigured: Boolean(OPENAI_API_KEY),
        duffelConfigured: Boolean(DUFFEL_ACCESS_TOKEN),
        serpApiConfigured: Boolean(SERPAPI_API_KEY),
        model: MODEL
    };
}

function extractOutputText(response) {
    for (const item of response.output || []) {
        if (item.type !== "message") continue;

        for (const content of item.content || []) {
            if (content.type === "output_text" && content.text) {
                return content.text;
            }
        }
    }

    throw new Error("The AI returned no text output.");
}

async function askOpenAI({ schemaName, schema, instructions, input }) {
    if (!OPENAI_API_KEY) {
        throw new Error("OPENAI_API_KEY is missing.");
    }

    const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: MODEL,
            store: false,
            instructions,
            input: JSON.stringify(input),
            text: {
                format: {
                    type: "json_schema",
                    name: schemaName,
                    strict: true,
                    schema
                }
            }
        })
    });

    const data = await response.json();

    if (!response.ok) {
        const message =
            data?.error?.message ||
            `OpenAI request failed (${response.status})`;

        throw new Error(message);
    }

    return JSON.parse(extractOutputText(data));
}

function addDays(dateString, days) {
    const date = new Date(`${dateString}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

async function duffelRequest(pathname, options = {}) {
    if (!DUFFEL_ACCESS_TOKEN) throw new Error("DUFFEL_ACCESS_TOKEN is missing.");

    const response = await fetch(`${DUFFEL_BASE_URL}${pathname}`, {
        ...options,
        headers: {
            "Authorization": `Bearer ${DUFFEL_ACCESS_TOKEN}`,
            "Duffel-Version": "v2",
            "Accept": "application/json",
            ...(options.headers || {})
        }
    });
    const data = await response.json();

    if (!response.ok) {
        const firstError = data?.errors?.[0];
        throw new Error(
            firstError?.message ||
            firstError?.title ||
            `Duffel request failed (${response.status})`
        );
    }

    return data;
}

async function resolveDuffelPlace(query) {
    const value = String(query || "").trim();

    if (!value) {
        throw new Error("Missing flight origin or destination.");
    }

    const result = await duffelRequest(
        `/places/suggestions?query=${encodeURIComponent(value)}`
    );

    const places = result.data || [];
    const exactCode = value.toUpperCase();

    const match =
        places.find((place) => place.iata_code === exactCode) ||
        places.find((place) => place.type === "city" && place.iata_code) ||
        places.find((place) => place.iata_code);

    if (!match) {
        throw new Error(
            `Duffel could not resolve "${value}" to an airport or city.`
        );
    }

    return {
        name: match.name,
        iataCode: match.iata_code,
        type: match.type
    };
}

function summarizeOffer(offer, travelers) {
    const totalAmount = Number(offer.total_amount || 0);

    return {
        offerId: offer.id,
        airline: offer.owner?.name || "Airline",
        totalAmount,
        currency: offer.total_currency || "USD",
        perPersonAmount: Number(
            (totalAmount / travelers).toFixed(2)
        ),
        expiresAt: offer.expires_at || "",

        slices: (offer.slices || []).map((slice) => ({
            origin: slice.origin?.iata_code || "",
            destination: slice.destination?.iata_code || "",
            duration: slice.duration || "",

            segments: (slice.segments || []).map((segment) => ({
                operatingCarrier:
                    segment.operating_carrier?.name || "",

                flightNumber:
                    segment.operating_carrier_flight_number || "",

                origin:
                    segment.origin?.iata_code || "",

                destination:
                    segment.destination?.iata_code || "",

                departingAt:
                    segment.departing_at || "",

                arrivingAt:
                    segment.arriving_at || ""
            }))
        }))
    };
}

async function searchDuffelFlights(input) {
    if (!input.includeFlights) {
        return {
            status: "skipped",
            reason: "Flights are excluded from this trip budget."
        };
    }

    if (!DUFFEL_ACCESS_TOKEN) {
        return {
            status: "unavailable",
            reason: "Duffel is not configured."
        };
    }

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(
            String(input.startDate || "")
        )
    ) {
        return {
            status: "unavailable",
            reason:
                "An exact start date is required for Duffel flight search."
        };
    }

    const travelers = Number(input.travelers);
    const days = Number(input.days);

    if (
        !Number.isInteger(travelers) ||
        travelers < 1
    ) {
        return {
            status: "unavailable",
            reason: "Invalid traveler count."
        };
    }

    if (
        !Number.isInteger(days) ||
        days < 1
    ) {
        return {
            status: "unavailable",
            reason: "Invalid trip length."
        };
    }

    try {
        const [origin, destination] =
            await Promise.all([
                resolveDuffelPlace(
                    input.departureLocation
                ),

                resolveDuffelPlace(
                    input.destination
                )
            ]);

        const returnDate =
            addDays(
                input.startDate,
                days - 1
            );

        const passengers =
            Array.from(
                { length: travelers },
                () => ({ type: "adult" })
            );

        const result =
            await duffelRequest(
                "/air/offer_requests?return_offers=true&supplier_timeout=10000",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        data: {
                            slices: [
                                {
                                    origin:
                                        origin.iataCode,

                                    destination:
                                        destination.iataCode,

                                    departure_date:
                                        input.startDate
                                },

                                {
                                    origin:
                                        destination.iataCode,

                                    destination:
                                        origin.iataCode,

                                    departure_date:
                                        returnDate
                                }
                            ],

                            passengers,

                            cabin_class:
                                "economy"
                        }
                    })
                }
            );

        const offers =
            (result.data?.offers || [])

                .map(
                    (offer) =>
                        summarizeOffer(
                            offer,
                            travelers
                        )
                )

                .filter(
                    (offer) =>
                        Number.isFinite(
                            offer.totalAmount
                        ) &&
                        offer.totalAmount > 0 &&
                        offer.currency === "USD"
                )

                .sort(
                    (a, b) =>
                        a.totalAmount -
                        b.totalAmount
                )

                .slice(0, 5);

        if (!offers.length) {
            return {
                status: "unavailable",

                reason:
                    "Duffel returned no usable USD flight offers.",

                origin,
                destination,

                outboundDate:
                    input.startDate,

                returnDate
            };
        }

        return {
            status: "available",

            source:
                "Duffel",

            liveMode:
                Boolean(
                    result.data?.live_mode
                ),

            dataLabel:
                result.data?.live_mode
                    ? "Duffel live flight search"
                    : "Duffel test flight data",

            origin,
            destination,

            outboundDate:
                input.startDate,

            returnDate,

            travelers,

            offers
        };

    } catch (error) {
        console.error(
            "Duffel flight search failed:",
            error.message || error
        );

        return {
            status: "unavailable",

            reason:
                error.message ||
                "Duffel flight search failed."
        };
    }
}

function extractHotelPrice(rate) {
    const values = [
        rate?.extracted_after_taxes_fees,
        rate?.extracted_display_price,
        rate?.extracted_lowest,
        rate?.after_taxes_fees,
        rate?.display_price,
        rate?.lowest
    ];

    for (const value of values) {
        if (
            typeof value === "number" &&
            Number.isFinite(value)
        ) {
            return value;
        }

        if (typeof value === "string") {
            const number = Number(
                value.replace(/[^0-9.]/g, "")
            );

            if (
                Number.isFinite(number) &&
                number > 0
            ) {
                return number;
            }
        }
    }

    return null;
}

async function searchSerpHotels(input) {
    if (!SERPAPI_API_KEY) {
        return {
            status: "unavailable",
            reason: "SerpApi is not configured."
        };
    }

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(
            String(input.startDate || "")
        )
    ) {
        return {
            status: "unavailable",
            reason:
                "An exact start date is required for hotel search."
        };
    }

    const days = Number(input.days);
    const travelers = Number(input.travelers);

    if (
        !Number.isInteger(days) ||
        days < 2
    ) {
        return {
            status: "skipped",
            reason:
                "This trip does not require an overnight hotel stay."
        };
    }

    if (
        !Number.isInteger(travelers) ||
        travelers < 1
    ) {
        return {
            status: "unavailable",
            reason: "Invalid traveler count."
        };
    }

    const checkOutDate =
        addDays(
            input.startDate,
            days - 1
        );

    try {
        const params =
            new URLSearchParams({
                engine: "google_hotels",
                q: `${input.destination} hotels`,
                check_in_date:
                    input.startDate,
                check_out_date:
                    checkOutDate,
                adults:
                    String(travelers),
                currency: "USD",
                gl: "us",
                hl: "en",
                api_key:
                    SERPAPI_API_KEY
            });

        const response =
            await fetch(
                `${SERPAPI_URL}?${params}`
            );

        const data =
            await response.json();

        if (
            !response.ok ||
            data.error
        ) {
            throw new Error(
                data.error ||
                `SerpApi request failed (${response.status})`
            );
        }

        const nights =
            days - 1;

        const hotels =
            (data.properties || [])
                .map((property) => {
                    const nightlyAmount =
                        extractHotelPrice(
                            property.rate_per_night
                        );

                    let totalAmount =
                        extractHotelPrice(
                            property.total_rate
                        );

                    if (
                        !totalAmount &&
                        nightlyAmount
                    ) {
                        totalAmount =
                            nightlyAmount *
                            nights;
                    }

                    return {
                        name:
                            property.name,

                        nightlyAmount,

                        totalAmount,

                        rating:
                            property.overall_rating ||
                            null,

                        reviews:
                            property.reviews ||
                            null,

                        hotelClass:
                            property.hotel_class ||
                            "",

                        checkInTime:
                            property.check_in_time ||
                            "",

                        checkOutTime:
                            property.check_out_time ||
                            ""
                    };
                })

                .filter(
                    (hotel) =>
                        hotel.name &&
                        Number.isFinite(
                            hotel.totalAmount
                        ) &&
                        hotel.totalAmount > 0
                )

                .slice(0, 10);

        if (!hotels.length) {
            return {
                status: "unavailable",
                reason:
                    "Google Hotels returned no usable hotel results."
            };
        }

        return {
            status: "available",
            source:
                "Google Hotels via SerpApi",

            checkInDate:
                input.startDate,

            checkOutDate,

            nights,

            travelers,

            hotels
        };

    } catch (error) {
        console.error(
            "Hotel search failed:",
            error.message || error
        );

        return {
            status: "unavailable",
            reason:
                error.message ||
                "Hotel search failed."
        };
    }
}

function selectHotelFromSearch(
    trip,
    hotelSearch
) {
    if (
        hotelSearch.status !==
        "available" ||
        !hotelSearch.hotels?.length
    ) {
        return null;
    }

    const suggestion =
        String(
            trip.accommodation
                ?.suggestion || ""
        )
            .trim()
            .toLowerCase();

    const exact =
        hotelSearch.hotels.find(
            (hotel) =>
                hotel.name
                    .toLowerCase() ===
                suggestion
        );

    if (exact) return exact;

    const contained =
        hotelSearch.hotels.find(
            (hotel) =>
                suggestion.includes(
                    hotel.name.toLowerCase()
                )
        );

    if (contained) return contained;

    return hotelSearch.hotels[0];
}

function isFlightActivity(activity) {
    const type = String(activity?.type || "").toLowerCase();
    const name = String(activity?.name || "").toLowerCase();
    const description = String(activity?.description || "").toLowerCase();

    return (
        type.includes("flight") ||
        name.includes("flight") ||
        description.includes("airfare is already included")
    );
}

function calculateDailyCosts(trip) {
    for (const day of trip.days || []) {
        const dailyTotal =
            [
                "morning",
                "afternoon",
                "evening",
                "night"
            ]
                .flatMap(
                    (section) =>
                        day[section] || []
                )
                .reduce(
                    (sum, activity) =>
                        sum +
                        Number(
                            activity.estimatedCost || 0
                        ),
                    0
                );

        day.estimatedDailyCost =
            Number(
                dailyTotal.toFixed(2)
            );
    }
}

function enforceTripBudget(
    trip,
    input,
    selectedFlight,
    selectedHotel,
    hotelSearch
) {
    const travelers = Number(
        input.travelers ||
        trip.tripSummary.travelers ||
        1
    );

    const enteredBudget = Number(
        input.budget ||
        trip.tripSummary.budgetAmount ||
        0
    );

    const budgetScope = String(
        input.budgetScope ||
        trip.tripSummary.budgetScope ||
        ""
    );

    const totalAvailableBudget =
        budgetScope.toLowerCase().includes("person")
            ? enteredBudget * travelers
            : enteredBudget;

    if (selectedFlight) {
        trip.budget.transportation =
            Number(selectedFlight.totalAmount);

        const localTransit =
            Number(trip.budget.localTransit || 0);

        trip.transportation.estimatedTotalCost =
            Number(
                (
                    selectedFlight.totalAmount +
                    localTransit
                ).toFixed(2)
            );

        for (const day of trip.days || []) {
            for (const section of [
                "morning",
                "afternoon",
                "evening",
                "night"
            ]) {
                for (const activity of day[section] || []) {
                    if (isFlightActivity(activity)) {
                        activity.estimatedCost = 0;
                    }
                }
            }
        }
    }

    if (selectedHotel) {
        trip.accommodation.suggestion =
            selectedHotel.name;

        if (
            Number.isFinite(
                selectedHotel.nightlyAmount
            )
        ) {
            trip.accommodation.estimatedNightlyCost =
                Number(
                    selectedHotel.nightlyAmount
                );
        }

        trip.accommodation.estimatedTotalCost =
            Number(
                selectedHotel.totalAmount
            );

        trip.budget.accommodation =
            Number(
                selectedHotel.totalAmount
            );

        if (selectedHotel.hotelClass) {
            trip.accommodation.recommendedType =
                selectedHotel.hotelClass;
        }

        const hotelNote =
            `Hotel pricing for ${selectedHotel.name} came from Google Hotels search data via SerpApi for ${hotelSearch.checkInDate} through ${hotelSearch.checkOutDate}. Rates and availability can change before booking.`;

        if (
            Array.isArray(
                trip.planningNotes
            ) &&
            !trip.planningNotes.some(
                (note) =>
                    note.includes(
                        "Google Hotels"
                    )
            )
        ) {
            trip.planningNotes.push(
                hotelNote
            );
        }
    }

    calculateDailyCosts(trip);

    const estimatedTotal =
        Number(trip.budget.transportation || 0) +
        Number(trip.budget.accommodation || 0) +
        Number(trip.budget.food || 0) +
        Number(trip.budget.activities || 0) +
        Number(trip.budget.localTransit || 0) +
        Number(trip.budget.miscellaneous || 0);

    trip.budget.estimatedTotal =
        Number(estimatedTotal.toFixed(2));

    trip.tripSummary.estimatedTotal =
        Number(estimatedTotal.toFixed(2));

    trip.tripSummary.budgetAmount =
        enteredBudget;

    trip.tripSummary.budgetScope =
        input.budgetScope ||
        trip.tripSummary.budgetScope;

    trip.tripSummary.remainingBudget =
        Number(
            (
                totalAvailableBudget -
                estimatedTotal
            ).toFixed(2)
        );

    return trip;
}

async function testOpenAIConnection() {
    const schema = {
        type: "object",
        additionalProperties: false,
        required: ["message"],
        properties: {
            message: { type: "string" }
        }
    };

    return await askOpenAI({
        schemaName: "vaycay_connection_test",
        schema,
        instructions: "Return a short message confirming that Vaycay AI is connected.",
        input: { test: true }
    });
}

async function generateTrip(input) {
    const [flightSearch, hotelSearch] = await Promise.all([
        searchDuffelFlights(input),
        searchSerpHotels(input)
    ]);
    console.log("HOTEL SEARCH RESULT:", hotelSearch);

    const selectedFlight =
        flightSearch.status === "available" &&
            flightSearch.offers?.length
            ? flightSearch.offers[0]
            : null;

    const flightSearchForAI = selectedFlight
        ? {
            ...flightSearch,
            selectedOffer: selectedFlight,
            offers: [selectedFlight]
        }
        : flightSearch;

    const hotelSearchForAI =
        hotelSearch.status === "available"
            ? {
                ...hotelSearch,
                hotels: hotelSearch.hotels.slice(0, 8)
            }
            : hotelSearch;

    let result = await askOpenAI({
        schemaName: "vaycay_itinerary",
        schema: itinerarySchema,
        instructions: plannerInstructions,
        input: {
            ...input,
            flightSearch: flightSearchForAI,
            hotelSearch: hotelSearchForAI
        }
    });

    const selectedHotel = selectHotelFromSearch(
        result,
        hotelSearchForAI
    );

    result = enforceTripBudget(
        result,
        input,
        selectedFlight,
        selectedHotel,
        hotelSearchForAI
    );

    return result;
}

async function suggestDestinations(input) {
    return await askOpenAI({
        schemaName: "vaycay_destination_matches",
        schema: destinationSchema,
        instructions: destinationInstructions,
        input
    });
}

async function editTrip(input) {
    return await askOpenAI({
        schemaName: "vaycay_revised_itinerary",
        schema: itinerarySchema,
        instructions: editInstructions,
        input
    });
}

module.exports = {
    getTripServiceStatus,
    testOpenAIConnection,
    generateTrip,
    suggestDestinations,
    editTrip
};