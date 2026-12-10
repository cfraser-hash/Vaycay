import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

import {
  editAiTrip,
  generateAiTrip,
  saveGeneratedTrip,
  suggestTripDestinations,
} from "../services/api";

import { getAuthToken } from "../services/authStorage";

const INTEREST_OPTIONS = [
  "Food",
  "Culture",
  "Nightlife",
  "Beaches",
  "Adventure",
  "Relaxation",
  "Nature",
  "History",
  "Shopping",
  "Sports",
];

const SETTING_OPTIONS = [
  "City",
  "Beach",
  "Mountains",
  "Island",
  "Countryside",
  "Snow / ski",
];

const QUICK_CHANGES = [
  "Make it cheaper",
  "More nightlife",
  "More wildlife",
  "Fewer crowds",
  "More hiking",
  "More vegetarian",
  "More relaxation",
  "Less driving",
  "More scenic",
];

function money(value: any) {
  const number = Number(value || 0);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(number);
}

function Field({
  label,
  children,
}: {
  label: string;
  children: any;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 800;

  return (
    <View style={wide ? styles.fieldHalf : styles.fieldFull}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}


export default function CreateTripScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 800;

  const [mode, setMode] = useState<"known" | "decide">("known");

  // Shared trip fields
  const [startDate, setStartDate] = useState("");
  const [days, setDays] = useState("5");
  const [travelers, setTravelers] = useState("2");
  const [ageRange, setAgeRange] = useState("19-22");
  const [budget, setBudget] = useState("2000");
  const [budgetScope, setBudgetScope] = useState<
    "per person" | "total group"
  >("per person");
  const [departureLocation, setDepartureLocation] = useState("");
  const [includeFlights, setIncludeFlights] = useState(true);

  // Known destination mode
  const [destination, setDestination] = useState("");
  const [accommodationPreference, setAccommodationPreference] =
    useState("No preference");
  const [pace, setPace] = useState("balanced");
  const [mobility, setMobility] = useState("No restrictions");
  const [vegetarian, setVegetarian] = useState(false);
  const [knownInterests, setKnownInterests] = useState<string[]>([
    "Food",
    "Beaches",
  ]);
  const [knownNotes, setKnownNotes] = useState("");

  // Help me decide mode
  const [groupType, setGroupType] = useState("Friends");
  const [weather, setWeather] = useState("No preference");
  const [domesticInternational, setDomesticInternational] =
    useState("No preference");
  const [maxFlightHours, setMaxFlightHours] = useState("10");
  const [settings, setSettings] = useState<string[]>([]);
  const [decideInterests, setDecideInterests] = useState<string[]>([
    "Food",
    "Beaches",
  ]);
  const [nightlifePreference, setNightlifePreference] = useState(3);
  const [decideNotes, setDecideNotes] = useState("");

  // Results
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [trip, setTrip] = useState<any>(null);
  const [originalPreferences, setOriginalPreferences] =
    useState<any>(null);

  // UI
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [error, setError] = useState("");
  const [customEdit, setCustomEdit] = useState("");
  const [savingTrip, setSavingTrip] = useState(false);
  const [savedItinerary, setSavedItinerary] = useState<any>(null);
  const [saveMessage, setSaveMessage] = useState("");

  function toggleItem(
    item: string,
    current: string[],
    setter: (items: string[]) => void
  ) {
    if (current.includes(item)) {
      setter(current.filter((value) => value !== item));
    } else {
      setter([...current, item]);
    }
  }

  function sharedPayload() {
    return {
      startDate,
      days: Number(days),
      travelers: Number(travelers),
      ageRange,
      budget: Number(budget),
      budgetScope,
      budgetCurrency: "USD",
      departureLocation,
      includeFlights,
    };
  }

  async function handleGenerateTrip() {
    if (!destination.trim()) {
      setError("Enter a destination first.");
      return;
    }

    try {
      setLoading(true);
      setLoadingMessage("Building your Vaycay itinerary...");
      setError("");
      setSuggestions([]);

      const payload = {
        ...sharedPayload(),
        destination: destination.trim(),
        accommodationPreference,
        mobility,
        vegetarian,
        pace,
        interests: knownInterests,
        notes: knownNotes,
      };

      const result = await generateAiTrip(payload);

      setTrip(result);
      setSaveMessage("");
      setOriginalPreferences(payload);
    } catch (err: any) {
      setError(err.message || "Unable to generate trip.");
    } finally {
      setLoading(false);
    }
  }

  async function handleHelpMeDecide() {
    try {
      setLoading(true);
      setLoadingMessage("Finding your 3 best destination matches...");
      setError("");
      setTrip(null);
      setSuggestions([]);

      const payload = {
        ...sharedPayload(),
        groupType,
        weatherPreference: weather,
        climate: weather,
        domesticInternational,
        maxFlightHours: Number(maxFlightHours),
        settings,
        scenery: settings.join(", "),
        interests: decideInterests,
        nightlifePreference,
        pace: "balanced",
        notes: decideNotes,
      };

      const result = await suggestTripDestinations(payload);

      setSuggestions(result);
      setOriginalPreferences(payload);
    } catch (err: any) {
      setError(err.message || "Unable to suggest destinations.");
    } finally {
      setLoading(false);
    }
  }

  async function buildSuggestedTrip(suggestion: any) {
    try {
      setLoading(true);
      setLoadingMessage(`Building your trip to ${suggestion.city}...`);
      setError("");

      const payload = {
        ...sharedPayload(),
        destination: `${suggestion.city}, ${suggestion.country}`,
        accommodationPreference: "No preference",
        interests: decideInterests,
        pace: "balanced",
        mobility: "No restrictions",
        vegetarian: false,
        notes: [
          "Destination selected through Vaycay Help Me Decide.",
          `Group type: ${groupType}.`,
          `Weather preference: ${weather}.`,
          `Preferred settings: ${settings.join(", ") || "No preference"}.`,
          `Nightlife preference: ${nightlifePreference}/5.`,
          decideNotes,
        ]
          .filter(Boolean)
          .join(" "),
      };

      const result = await generateAiTrip(payload);

      setDestination(`${suggestion.city}, ${suggestion.country}`);
      setTrip(result);
      setSaveMessage("");
      setOriginalPreferences(payload);
      setSuggestions([]);
      setMode("known");
    } catch (err: any) {
      setError(err.message || "Unable to build selected trip.");
    } finally {
      setLoading(false);
    }
  }

  async function handleEditTrip(editRequest: string) {
    if (!trip || !editRequest.trim()) return;

    try {
      setLoading(true);
      setLoadingMessage("Updating your itinerary...");
      setError("");

      const result = await editAiTrip({
        originalPreferences,
        currentItinerary: trip,
        editRequest,
      });

      setTrip(result);
      setSaveMessage("");
      setCustomEdit("");
    } catch (err: any) {
      setError(err.message || "Unable to update trip.");
    } finally {
      setLoading(false);
    }
  }

  


  async function handleSaveTrip() {
    if (!trip || savingTrip || savedItinerary === trip) {
      return;
    }

    try {
      setSavingTrip(true);
      setSaveMessage("");
      setError("");

      const token = await getAuthToken();

      if (!token) {
        throw new Error("Please log in to save your trip.");
      }

      await saveGeneratedTrip(token, trip);

      setSavedItinerary(trip);
      setSaveMessage("Trip saved successfully!");

    } catch (err: any) {
      setSaveMessage(
        err.message || "Unable to save trip."
      );
    } finally {
      setSavingTrip(false);
    }
  }


  function OptionButton({
    label,
    selected,
    onPress,
  }: {
    label: string;
    selected: boolean;
    onPress: () => void;
  }) {
    return (
      <TouchableOpacity
        style={[styles.chip, selected && styles.chipSelected]}
        onPress={onPress}
      >
        <Text
          style={[
            styles.chipText,
            selected && styles.chipTextSelected,
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  }

  function ActivityList({ activities }: { activities: any[] }) {
    if (!activities?.length) {
      return <Text style={styles.emptyText}>Open / flexible</Text>;
    }

    return (
      <>
        {activities.map((activity, index) => (
          <View
            style={styles.activityCard}
            key={`${activity.name}-${index}`}
          >
            <View style={styles.activityTop}>
              <Text style={styles.activityTime}>
                {activity.startTime}
              </Text>

              <Text style={styles.activityCost}>
                {money(activity.estimatedCost)}
              </Text>
            </View>

            <Text style={styles.activityName}>
              {activity.name}
            </Text>

            <Text style={styles.activityMeta}>
              {activity.type} · {activity.duration}
            </Text>

            <Text style={styles.activityLocation}>
              {activity.location}
            </Text>

            <Text style={styles.activityDescription}>
              {activity.description}
            </Text>

            <Text style={styles.whyText}>
              Why: {activity.whyRecommended}
            </Text>
          </View>
        ))}
      </>
    );
  }

  return (
    <ScrollView style={styles.page}>
      <View style={styles.container}>
        <Text style={styles.eyebrow}>VAYCAY AI</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)/saved");
            }
          }}
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color="#2E6650"
          />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>Plan your next trip</Text>
        <Text style={styles.subheading}>
          Tell us what you want. Vaycay handles the rest.
        </Text>

        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[
              styles.modeButton,
              mode === "known" && styles.modeButtonActive,
            ]}
            onPress={() => {
              setMode("known");
              setSuggestions([]);
              setError("");
            }}
          >
            <Text
              style={[
                styles.modeText,
                mode === "known" && styles.modeTextActive,
              ]}
            >
              I know where I want to go
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.modeButton,
              mode === "decide" && styles.modeButtonActive,
            ]}
            onPress={() => {
              setMode("decide");
              setSuggestions([]);
              setError("");
            }}
          >
            <Text
              style={[
                styles.modeText,
                mode === "decide" && styles.modeTextActive,
              ]}
            >
              Help me decide
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>
            {mode === "known"
              ? "Build my trip"
              : "Find my destination"}
          </Text>

          {mode === "known" && (
            <View style={styles.formRow}>
              <Field label="Destination">
                <TextInput
                  style={styles.input}
                  placeholder="Tokyo, Banff, Barcelona..."
                  value={destination}
                  onChangeText={setDestination}
                />
              </Field>

              <Field label="Departure city / airport">
                <TextInput
                  style={styles.input}
                  placeholder="New York (JFK)"
                  value={departureLocation}
                  onChangeText={setDepartureLocation}
                />
              </Field>
            </View>
          )}

          {mode === "decide" && (
            <View style={styles.formRow}>
              <Field label="Departure city / airport">
                <TextInput
                  style={styles.input}
                  placeholder="New York (JFK)"
                  value={departureLocation}
                  onChangeText={setDepartureLocation}
                />
              </Field>

              <Field label="Start date / time of year">
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  value={startDate}
                  onChangeText={setStartDate}
                />
              </Field>
            </View>
          )}

          {mode === "known" && (
            <View style={styles.formRow}>
              <Field label="Start date">
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  value={startDate}
                  onChangeText={setStartDate}
                />
              </Field>

              <Field label="Trip length (days)">
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={days}
                  onChangeText={setDays}
                />
              </Field>
            </View>
          )}

          {mode === "decide" && (
            <View style={styles.formRow}>
              <Field label="Trip length (days)">
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={days}
                  onChangeText={setDays}
                />
              </Field>

              <Field label="Travelers">
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={travelers}
                  onChangeText={setTravelers}
                />
              </Field>
            </View>
          )}

          {mode === "known" && (
            <View style={styles.formRow}>
              <Field label="Travelers">
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={travelers}
                  onChangeText={setTravelers}
                />
              </Field>

              <Field label="Age range">
                <TextInput
                  style={styles.input}
                  placeholder="19-22"
                  value={ageRange}
                  onChangeText={setAgeRange}
                />
              </Field>
            </View>
          )}

          {mode === "decide" && (
            <View style={styles.formRow}>
              <Field label="Age range">
                <TextInput
                  style={styles.input}
                  value={ageRange}
                  onChangeText={setAgeRange}
                />
              </Field>

              <Field label="Maximum flight time">
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={maxFlightHours}
                  onChangeText={setMaxFlightHours}
                />
              </Field>
            </View>
          )}

          <View style={styles.formRow}>
            <Field label="Budget (USD)">
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={budget}
                onChangeText={setBudget}
              />
            </Field>

            <Field label="Budget scope">
              <View style={styles.chipRow}>
                <OptionButton
                  label="Per person"
                  selected={budgetScope === "per person"}
                  onPress={() => setBudgetScope("per person")}
                />

                <OptionButton
                  label="Total group"
                  selected={budgetScope === "total group"}
                  onPress={() => setBudgetScope("total group")}
                />
              </View>
            </Field>
          </View>

          <View style={styles.switchLine}>
            <View>
              <Text style={styles.label}>Include flights in budget?</Text>
              <Text style={styles.helper}>
                Duffel flight pricing will be included when available.
              </Text>
            </View>

            <Switch
              value={includeFlights}
              onValueChange={setIncludeFlights}
            />
          </View>

          {mode === "known" ? (
            <>
              <Text style={styles.label}>Accommodation</Text>
              <View style={styles.chipRow}>
                {[
                  "No preference",
                  "Hotel",
                  "Hostel",
                  "Apartment",
                  "Resort",
                ].map((item) => (
                  <OptionButton
                    key={item}
                    label={item}
                    selected={accommodationPreference === item}
                    onPress={() =>
                      setAccommodationPreference(item)
                    }
                  />
                ))}
              </View>

              <Text style={styles.label}>Trip pace</Text>
              <View style={styles.chipRow}>
                {[
                  ["relaxed", "Relaxed"],
                  ["balanced", "Balanced"],
                  ["packed", "Packed"],
                ].map(([value, label]) => (
                  <OptionButton
                    key={value}
                    label={label}
                    selected={pace === value}
                    onPress={() => setPace(value)}
                  />
                ))}
              </View>

              <Text style={styles.label}>Mobility</Text>
              <View style={styles.chipRow}>
                {[
                  "No restrictions",
                  "Limit walking",
                  "Accessible options",
                ].map((item) => (
                  <OptionButton
                    key={item}
                    label={item}
                    selected={mobility === item}
                    onPress={() => setMobility(item)}
                  />
                ))}
              </View>

              <View style={styles.switchLine}>
                <Text style={styles.label}>
                  Vegetarian-friendly planning
                </Text>

                <Switch
                  value={vegetarian}
                  onValueChange={setVegetarian}
                />
              </View>

              <Text style={styles.label}>What matters most?</Text>
              <View style={styles.chipRow}>
                {INTEREST_OPTIONS.map((item) => (
                  <OptionButton
                    key={item}
                    label={item}
                    selected={knownInterests.includes(item)}
                    onPress={() =>
                      toggleItem(
                        item,
                        knownInterests,
                        setKnownInterests
                      )
                    }
                  />
                ))}
              </View>

              <Text style={styles.label}>Anything else?</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                placeholder="Tell Vaycay anything else about the trip..."
                value={knownNotes}
                onChangeText={setKnownNotes}
              />

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleGenerateTrip}
              >
                <Text style={styles.primaryButtonText}>
                  Build my trip
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.formRow}>
                <Field label="Who are you going with?">
                  <View style={styles.chipRow}>
                    {[
                      "Solo",
                      "Partner",
                      "Friends",
                      "Family",
                    ].map((item) => (
                      <OptionButton
                        key={item}
                        label={item}
                        selected={groupType === item}
                        onPress={() => setGroupType(item)}
                      />
                    ))}
                  </View>
                </Field>

                <Field label="Weather">
                  <View style={styles.chipRow}>
                    {[
                      "No preference",
                      "Warm",
                      "Mild",
                      "Cold",
                      "Snow",
                    ].map((item) => (
                      <OptionButton
                        key={item}
                        label={item}
                        selected={weather === item}
                        onPress={() => setWeather(item)}
                      />
                    ))}
                  </View>
                </Field>
              </View>

              <Text style={styles.label}>
                Domestic or international?
              </Text>
              <View style={styles.chipRow}>
                {[
                  "No preference",
                  "Domestic",
                  "International",
                ].map((item) => (
                  <OptionButton
                    key={item}
                    label={item}
                    selected={domesticInternational === item}
                    onPress={() =>
                      setDomesticInternational(item)
                    }
                  />
                ))}
              </View>

              <Text style={styles.label}>Setting</Text>
              <View style={styles.chipRow}>
                {SETTING_OPTIONS.map((item) => (
                  <OptionButton
                    key={item}
                    label={item}
                    selected={settings.includes(item)}
                    onPress={() =>
                      toggleItem(item, settings, setSettings)
                    }
                  />
                ))}
              </View>

              <Text style={styles.label}>What matters most?</Text>
              <View style={styles.chipRow}>
                {INTEREST_OPTIONS.map((item) => (
                  <OptionButton
                    key={item}
                    label={item}
                    selected={decideInterests.includes(item)}
                    onPress={() =>
                      toggleItem(
                        item,
                        decideInterests,
                        setDecideInterests
                      )
                    }
                  />
                ))}
              </View>

              <Text style={styles.label}>
                Relaxation ↔ Nightlife
              </Text>

              <View style={styles.chipRow}>
                {[1, 2, 3, 4, 5].map((number) => (
                  <OptionButton
                    key={number}
                    label={String(number)}
                    selected={nightlifePreference === number}
                    onPress={() =>
                      setNightlifePreference(number)
                    }
                  />
                ))}
              </View>

              <View style={styles.scaleLabels}>
                <Text style={styles.helper}>Relax</Text>
                <Text style={styles.helper}>Nightlife</Text>
              </View>

              <Text style={styles.label}>Anything else?</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                placeholder="We want somewhere different, don't care about luxury, etc."
                value={decideNotes}
                onChangeText={setDecideNotes}
              />

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleHelpMeDecide}
              >
                <Text style={styles.primaryButtonText}>
                  Give me 3 destinations
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {loading && (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" />
            <Text style={styles.loadingText}>
              {loadingMessage}
            </Text>
          </View>
        )}

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {suggestions.length > 0 && (
          <View style={styles.resultsSection}>
            <Text style={styles.resultsHeading}>
              Your 3 Vaycay matches
            </Text>

            {suggestions.map((item, index) => (
              <View
                style={styles.destinationCard}
                key={`${item.city}-${index}`}
              >
                <View style={styles.destinationTop}>
                  <View>
                    <Text style={styles.destinationRank}>
                      #{index + 1}
                    </Text>
                    <Text style={styles.destinationTitle}>
                      {item.city}, {item.country}
                    </Text>
                  </View>

                  <View style={styles.scoreBadge}>
                    <Text style={styles.scoreText}>
                      {item.matchScore}%
                    </Text>
                  </View>
                </View>

                <View style={styles.chipRow}>
                  {item.vibeTags?.map((tag: string) => (
                    <View style={styles.tag} key={tag}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>

                <Text style={styles.bodyText}>{item.reason}</Text>

                <Text style={styles.budgetRange}>
                  Rough budget: {money(item.estimatedBudgetLow)} –{" "}
                  {money(item.estimatedBudgetHigh)}
                </Text>

                <Text style={styles.previewText}>
                  {item.tripPreview}
                </Text>

                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={() => buildSuggestedTrip(item)}
                >
                  <Text style={styles.primaryButtonText}>
                    Build this trip
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {trip && (
          <View style={styles.resultsSection}>
            <Text style={styles.tripTitle}>{trip.title}</Text>

            <Text style={styles.tripDestination}>
              {trip.destination}, {trip.country}
            </Text>

            <TouchableOpacity
              style={[
                styles.primaryButton,
                {
                  marginBottom: 12,
                  opacity: savingTrip || savedItinerary === trip || loading
                    ? 0.6
                    : 1,
                },
              ]}
              onPress={handleSaveTrip}
              disabled={savingTrip || savedItinerary === trip || loading}
            >
              {savingTrip ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {savedItinerary === trip ? "✓ Trip Saved" : "Save Trip"}
                </Text>
              )}
            </TouchableOpacity>

            {saveMessage !== "" && (
              <Text
                style={{
                  color: savedItinerary === trip ? "#2E6650" : "#B91C1C",
                  textAlign: "center",
                  marginBottom: 15,
                  fontWeight: "600",
                }}
              >
                {saveMessage}
              </Text>
            )}


            <View style={styles.metricsGrid}>
              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>
                  Estimated total
                </Text>
                <Text style={styles.metricValue}>
                  {money(trip.tripSummary?.estimatedTotal)}
                </Text>
              </View>

              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Available budget</Text>
                <Text style={styles.metricValue}>
                  {money(
                    trip.tripSummary?.budgetScope === "per person"
                      ? trip.tripSummary?.budgetAmount *
                      trip.tripSummary?.travelers
                      : trip.tripSummary?.budgetAmount
                  )}
                </Text>
              </View>

              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Remaining</Text>
                <Text style={styles.metricValue}>
                  {money(trip.tripSummary?.remainingBudget)}
                </Text>
              </View>

              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Travelers</Text>
                <Text style={styles.metricValue}>
                  {trip.tripSummary?.travelers}
                </Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.cardHeading}>Trip summary</Text>

              <Text style={styles.bodyText}>
                {trip.tripSummary?.vibeSummary}
              </Text>

              <Text style={styles.detailText}>
                {trip.tripSummary?.startDate} →{" "}
                {trip.tripSummary?.endDate} ·{" "}
                {trip.tripSummary?.numberOfDays} days ·{" "}
                {trip.tripSummary?.budgetScope}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.cardHeading}>Stay</Text>

              <Text style={styles.highlightText}>
                {trip.accommodation?.suggestion}
              </Text>

              <Text style={styles.detailText}>
                {trip.accommodation?.area}
              </Text>

              <Text style={styles.bodyText}>
                {money(trip.accommodation?.estimatedNightlyCost)}
                /night ·{" "}
                {money(trip.accommodation?.estimatedTotalCost)} total
              </Text>

              <Text style={styles.bodyText}>
                {trip.accommodation?.reason}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.cardHeading}>
                Transportation
              </Text>

              <Text style={styles.bodyText}>
                <Text style={styles.bold}>Arrival: </Text>
                {trip.transportation?.arrivalGuidance}
              </Text>

              <Text style={styles.bodyText}>
                <Text style={styles.bold}>Getting around: </Text>
                {trip.transportation?.localTransport}
              </Text>

              <Text style={styles.bodyText}>
                <Text style={styles.bold}>Estimated: </Text>
                {money(
                  trip.transportation?.estimatedTotalCost
                )}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.cardHeading}>
                Budget breakdown
              </Text>

              <View style={styles.budgetGrid}>
                {Object.entries(trip.budget || {}).map(
                  ([key, value]) => (
                    <View style={styles.budgetItem} key={key}>
                      <Text style={styles.budgetLabel}>
                        {key
                          .replace(/([A-Z])/g, " $1")
                          .replace(/^./, (letter) =>
                            letter.toUpperCase()
                          )}
                      </Text>

                      <Text style={styles.budgetValue}>
                        {money(value)}
                      </Text>
                    </View>
                  )
                )}
              </View>
            </View>

            <Text style={styles.resultsHeading}>
              Day-by-day itinerary
            </Text>

            {trip.days?.map((day: any) => (
              <View style={styles.dayCard} key={day.day}>
                <Text style={styles.dayTitle}>
                  Day {day.day}: {day.theme}
                </Text>

                <Text style={styles.dayMeta}>
                  {day.date} · {day.cityOrArea} · about{" "}
                  {money(day.estimatedDailyCost)}
                </Text>

                <Text style={styles.dayPartTitle}>Morning</Text>
                <ActivityList activities={day.morning} />

                <Text style={styles.dayPartTitle}>Afternoon</Text>
                <ActivityList activities={day.afternoon} />

                <Text style={styles.dayPartTitle}>Evening</Text>
                <ActivityList activities={day.evening} />

                <Text style={styles.dayPartTitle}>Night</Text>
                <ActivityList activities={day.night} />
              </View>
            ))}

            <View style={styles.summaryCard}>
              <Text style={styles.cardHeading}>
                Planning notes
              </Text>

              {trip.planningNotes?.map(
                (note: string, index: number) => (
                  <View style={styles.noteRow} key={index}>
                    <Text style={styles.noteBullet}>•</Text>
                    <Text style={styles.noteText}>{note}</Text>
                  </View>
                )
              )}
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.cardHeading}>
                Change this trip
              </Text>

              <Text style={styles.bodyText}>
                Make a quick change or ask Vaycay for anything.
              </Text>

              <View style={styles.chipRow}>
                {QUICK_CHANGES.map((change) => (
                  <TouchableOpacity
                    style={styles.editChip}
                    key={change}
                    onPress={() => handleEditTrip(change)}
                  >
                    <Text style={styles.editChipText}>
                      {change}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                placeholder="Ask Vaycay to change anything..."
                value={customEdit}
                onChangeText={setCustomEdit}
              />

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => handleEditTrip(customEdit)}
              >
                <Text style={styles.primaryButtonText}>
                  Update itinerary
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#F5F6F2",
  },

  container: {
    width: "100%",
    maxWidth: 1100,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingVertical: 36,
  },

  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    color: "#2E6650",
    marginBottom: 8,
  },

  heading: {
    fontSize: 42,
    fontWeight: "800",
    color: "#111111",
  },

  subheading: {
    fontSize: 16,
    color: "#666666",
    marginTop: 8,
    marginBottom: 24,
  },

  modeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 18,
  },

  modeButton: {
    borderWidth: 1,
    borderColor: "#2E6650",
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 18,
    backgroundColor: "#FFFFFF",
  },

  modeButtonActive: {
    backgroundColor: "#2E6650",
  },

  modeText: {
    color: "#2E6650",
    fontWeight: "700",
  },

  modeTextActive: {
    color: "#FFFFFF",
  },

  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: "#E0E4DF",
  },

  sectionTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111111",
    marginBottom: 20,
  },

  formRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },

  fieldHalf: {
    flexGrow: 1,
    flexBasis: "47%",
    minWidth: 280,
  },

  fieldFull: {
    width: "100%",
  },

  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#222222",
    marginBottom: 7,
    marginTop: 12,
  },

  helper: {
    color: "#777777",
    fontSize: 12,
  },

  input: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CDD3CE",
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111111",
  },

  textArea: {
    minHeight: 90,
    textAlignVertical: "top",
  },

  switchLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    marginVertical: 14,
  },

  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },

  chip: {
    borderWidth: 1,
    borderColor: "#CDD3CE",
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: "#FFFFFF",
  },

  chipSelected: {
    borderColor: "#2E6650",
    backgroundColor: "#E5F0EA",
  },

  chipText: {
    color: "#333333",
    fontWeight: "600",
  },

  chipTextSelected: {
    color: "#2E6650",
  },

  scaleLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  primaryButton: {
    backgroundColor: "#2E6650",
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: "center",
    marginTop: 14,
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },

  loadingCard: {
    marginTop: 20,
    padding: 24,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E0E4DF",
  },

  loadingText: {
    marginTop: 10,
    fontWeight: "600",
  },

  errorCard: {
    backgroundColor: "#FFF1F1",
    borderRadius: 12,
    padding: 14,
    marginTop: 18,
  },

  errorText: {
    color: "#A52424",
    fontWeight: "600",
  },

  resultsSection: {
    marginTop: 28,
  },

  resultsHeading: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111111",
    marginBottom: 14,
  },

  destinationCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: "#E0E4DF",
    marginBottom: 14,
  },

  destinationTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },

  destinationRank: {
    color: "#2E6650",
    fontWeight: "800",
    marginBottom: 4,
  },

  destinationTitle: {
    fontSize: 22,
    fontWeight: "800",
  },

  scoreBadge: {
    backgroundColor: "#E5F0EA",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignSelf: "flex-start",
  },

  scoreText: {
    color: "#2E6650",
    fontWeight: "800",
  },

  tag: {
    backgroundColor: "#F0F2EF",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 12,
  },

  tagText: {
    fontSize: 12,
    fontWeight: "600",
  },

  bodyText: {
    fontSize: 14,
    lineHeight: 22,
    color: "#444444",
    marginTop: 8,
  },

  budgetRange: {
    fontWeight: "800",
    marginTop: 12,
    color: "#2E6650",
  },

  previewText: {
    color: "#555555",
    marginTop: 8,
    lineHeight: 20,
  },

  tripTitle: {
    fontSize: 34,
    fontWeight: "800",
    color: "#111111",
  },

  tripDestination: {
    fontSize: 16,
    color: "#666666",
    marginTop: 4,
    marginBottom: 18,
  },

  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },

  metricCard: {
    flexGrow: 1,
    flexBasis: 180,
    backgroundColor: "#2E6650",
    borderRadius: 14,
    padding: 16,
  },

  metricLabel: {
    color: "#DDEBE4",
    fontSize: 12,
    fontWeight: "700",
  },

  metricValue: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    marginTop: 4,
  },

  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E0E4DF",
    marginBottom: 14,
  },

  cardHeading: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111111",
    marginBottom: 6,
  },

  highlightText: {
    fontSize: 17,
    fontWeight: "800",
    color: "#2E6650",
    marginTop: 6,
  },

  detailText: {
    color: "#666666",
    marginTop: 5,
  },

  bold: {
    fontWeight: "800",
    color: "#222222",
  },

  budgetGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 10,
  },

  budgetItem: {
    flexGrow: 1,
    flexBasis: 145,
    backgroundColor: "#F5F6F2",
    borderRadius: 12,
    padding: 14,
  },

  budgetLabel: {
    fontSize: 12,
    color: "#666666",
    fontWeight: "700",
  },

  budgetValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111111",
    marginTop: 4,
  },

  dayCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: "#E0E4DF",
    marginBottom: 16,
  },

  dayTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#111111",
  },

  dayMeta: {
    color: "#666666",
    marginTop: 5,
    marginBottom: 14,
  },

  dayPartTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#2E6650",
    marginTop: 16,
    marginBottom: 8,
  },

  activityCard: {
    borderLeftWidth: 3,
    borderLeftColor: "#2E6650",
    paddingLeft: 14,
    paddingVertical: 8,
    marginBottom: 10,
  },

  activityTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },

  activityTime: {
    fontWeight: "800",
    color: "#333333",
  },

  activityCost: {
    fontWeight: "800",
    color: "#2E6650",
  },

  activityName: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: 4,
  },

  activityMeta: {
    fontSize: 12,
    color: "#777777",
    marginTop: 3,
  },

  activityLocation: {
    fontSize: 13,
    fontWeight: "600",
    color: "#555555",
    marginTop: 4,
  },

  activityDescription: {
    lineHeight: 20,
    color: "#444444",
    marginTop: 5,
  },

  whyText: {
    lineHeight: 20,
    color: "#666666",
    marginTop: 5,
    fontStyle: "italic",
  },

  emptyText: {
    color: "#888888",
    fontStyle: "italic",
  },

  noteRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },

  noteBullet: {
    color: "#2E6650",
    fontWeight: "800",
  },

  noteText: {
    flex: 1,
    color: "#444444",
    lineHeight: 20,
  },

  editChip: {
    backgroundColor: "#E5F0EA",
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 9,
    marginTop: 8,
  },

  editChipText: {
    color: "#2E6650",
    fontWeight: "700",
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    paddingVertical: 10,
    marginBottom: 16,
  },

  backButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#2E6650",
  },
});