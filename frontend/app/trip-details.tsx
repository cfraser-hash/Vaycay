
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

import {
    getTripById,
    type SavedTrip,
} from "../services/api";

import { getAuthToken } from "../services/authStorage";

function money(value: any) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "Not available";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function ActivityList({ activities }: { activities: any[] }) {
  if (!Array.isArray(activities) || !activities.length) {
    return (
      <Text style={styles.secondaryText}>
        Open / flexible
      </Text>
    );
  }

  return (
    <>
      {activities.map((activity, index) => (
        <View style={styles.activityCard} key={index}>
          <View style={styles.row}>
            <Text style={styles.activityTime}>
              {activity.startTime}
            </Text>

            <Text style={styles.cost}>
              {money(activity.estimatedCost)}
            </Text>
          </View>

          <Text style={styles.activityName}>
            {activity.name}
          </Text>

          <Text style={styles.secondaryText}>
            {activity.type} · {activity.duration}
          </Text>

          <Text style={styles.bodyText}>
            {activity.location}
          </Text>

          <Text style={styles.bodyText}>
            {activity.description}
          </Text>

          {!!activity.whyRecommended && (
            <Text style={styles.secondaryText}>
              Why: {activity.whyRecommended}
            </Text>
          )}
        </View>
      ))}
    </>
  );
}

export default function TripDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [savedTrip, setSavedTrip] =
    useState<SavedTrip | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTrip() {
      try {
        setLoading(true);
        setError("");
        setSavedTrip(null);

        if (!id) {
          throw new Error("Trip ID is missing.");
        }

        const token = await getAuthToken();

        if (!token) {
          throw new Error("Please log in to view this trip.");
        }

        const result = await getTripById(token, id);

        if (!result) {
          throw new Error("Trip not found.");
        }

        if (active) {
          setSavedTrip(result);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load trip."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadTrip();

    return () => {
      active = false;
    };
  }, [id]);

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/saved");
    }
  }

  const trip = savedTrip?.itinerary;
  const summary = trip?.tripSummary;

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
      >
        <Ionicons
          name="arrow-back"
          size={22}
          color="#176B58"
        />

        <Text style={styles.backText}>
          Saved Trips
        </Text>
      </TouchableOpacity>

      {loading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator
            size="large"
            color="#176B58"
          />

          <Text style={styles.secondaryText}>
            Loading your itinerary...
          </Text>
        </View>
      ) : error || !savedTrip ? (
        <View style={styles.card}>
          <Text style={styles.errorText}>
            {error || "Trip not found."}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.hero}>
            <Text style={styles.eyebrow}>
              VAYCAY · SAVED TRIP
            </Text>

            <Ionicons
              name="airplane-outline"
              size={36}
              color="#FFFFFF"
            />

            <Text style={styles.title}>
              {savedTrip.title || savedTrip.destination}
            </Text>

            <Text style={styles.destination}>
              {savedTrip.destination}
              {savedTrip.country
                ? `, ${savedTrip.country}`
                : ""}
            </Text>

            <Text style={styles.heroDate}>
              {String(savedTrip.startDate || "").slice(0, 10)}
              {" → "}
              {String(savedTrip.endDate || "").slice(0, 10)}
            </Text>
          </View>

          <View style={styles.metricsGrid}>
            <View style={styles.metricCard}>
              <Text style={styles.secondaryText}>
                Budget
              </Text>

              <Text style={styles.metricValue}>
                {money(savedTrip.budget)}
              </Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.secondaryText}>
                Estimated total
              </Text>

              <Text style={styles.metricValue}>
                {money(summary?.estimatedTotal)}
              </Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.secondaryText}>
                Duration
              </Text>

              <Text style={styles.metricValue}>
                {summary?.numberOfDays ?? "—"} days
              </Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.secondaryText}>
                Travelers
              </Text>

              <Text style={styles.metricValue}>
                {summary?.travelers ?? "—"}
              </Text>
            </View>
          </View>

          {!trip && (
            <View style={styles.card}>
              <Text style={styles.errorText}>
                The full itinerary is unavailable for this trip.
              </Text>
            </View>
          )}

          {summary && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Trip Summary
              </Text>

              <Text style={styles.bodyText}>
                {summary.vibeSummary}
              </Text>

              <Text style={styles.bodyText}>
                Budget scope: {summary.budgetScope}
              </Text>

              <Text style={styles.cost}>
                Remaining: {money(summary.remainingBudget)}
              </Text>
            </View>
          )}

          {trip?.accommodation && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Accommodation
              </Text>

              <Text style={styles.activityName}>
                {trip.accommodation.suggestion}
              </Text>

              <Text style={styles.secondaryText}>
                {trip.accommodation.area}
              </Text>

              <Text style={styles.cost}>
                {money(trip.accommodation.estimatedNightlyCost)}
                /night
              </Text>

              <Text style={styles.bodyText}>
                Total: {money(
                  trip.accommodation.estimatedTotalCost
                )}
              </Text>

              <Text style={styles.bodyText}>
                {trip.accommodation.reason}
              </Text>
            </View>
          )}

          {trip?.transportation && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Transportation
              </Text>

              <Text style={styles.activityName}>
                Arrival
              </Text>

              <Text style={styles.bodyText}>
                {trip.transportation.arrivalGuidance}
              </Text>

              <Text style={styles.activityName}>
                Getting Around
              </Text>

              <Text style={styles.bodyText}>
                {trip.transportation.localTransport}
              </Text>

              <Text style={styles.cost}>
                Estimated: {money(
                  trip.transportation.estimatedTotalCost
                )}
              </Text>
            </View>
          )}

          {trip?.budget && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Budget Breakdown
              </Text>

              {Object.entries(trip.budget).map(
                ([key, value]) => (
                  <View style={styles.budgetRow} key={key}>
                    <Text style={styles.budgetLabel}>
                      {key
                        .replace(/([A-Z])/g, " $1")
                        .replace(/^./, letter =>
                          letter.toUpperCase()
                        )}
                    </Text>

                    <Text style={styles.cost}>
                      {money(value)}
                    </Text>
                  </View>
                )
              )}
            </View>
          )}

          {Array.isArray(trip?.days) && (
            <>
              <Text style={styles.heading}>
                Day-by-Day Itinerary
              </Text>

              {trip.days.map((day: any, index: number) => (
                <View style={styles.card} key={index}>
                  <Text style={styles.dayTitle}>
                    Day {day.day}: {day.theme}
                  </Text>

                  <Text style={styles.secondaryText}>
                    {day.date} · {day.cityOrArea}
                  </Text>

                  <Text style={styles.cost}>
                    Estimated daily cost:{" "}
                    {money(day.estimatedDailyCost)}
                  </Text>

                  {[
                    ["Morning", day.morning],
                    ["Afternoon", day.afternoon],
                    ["Evening", day.evening],
                    ["Night", day.night],
                  ].map(([label, activities]) => (
                    <View key={label}>
                      <Text style={styles.dayPart}>
                        {label}
                      </Text>

                      <ActivityList activities={activities} />
                    </View>
                  ))}
                </View>
              ))}
            </>
          )}

          {Array.isArray(trip?.planningNotes) && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Planning Notes
              </Text>

              {trip.planningNotes.map(
                (note: string, index: number) => (
                  <Text style={styles.bodyText} key={index}>
                    • {note}
                  </Text>
                )
              )}
            </View>
          )}

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleBack}
          >
            <Text style={styles.primaryButtonText}>
              Back to Saved Trips
            </Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#F8FAF9",
  },

  container: {
    width: "100%",
    maxWidth: 1000,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 45,
    paddingBottom: 60,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 24,
  },

  backText: {
    color: "#176B58",
    fontSize: 16,
    fontWeight: "600",
  },

  hero: {
    backgroundColor: "#176B58",
    padding: 26,
    borderRadius: 22,
    marginBottom: 20,
    gap: 10,
  },

  eyebrow: {
    color: "#D9E9DF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },

  title: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
  },

  destination: {
    color: "#E3EFE8",
    fontSize: 17,
  },

  heroDate: {
    color: "#E3EFE8",
    fontSize: 14,
  },

  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },

  metricCard: {
    flexGrow: 1,
    flexBasis: "45%",
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8EEEA",
    gap: 8,
  },

  metricValue: {
    color: "#176B58",
    fontSize: 22,
    fontWeight: "800",
  },

  card: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E8EEEA",
    marginBottom: 16,
    gap: 10,
  },

  sectionTitle: {
    color: "#172B26",
    fontSize: 21,
    fontWeight: "800",
    marginBottom: 4,
  },

  heading: {
    color: "#172B26",
    fontSize: 25,
    fontWeight: "800",
    marginTop: 12,
    marginBottom: 18,
  },

  bodyText: {
    color: "#46564E",
    fontSize: 14,
    lineHeight: 22,
  },

  secondaryText: {
    color: "#718079",
    fontSize: 13,
    lineHeight: 20,
  },

  cost: {
    color: "#176B58",
    fontSize: 14,
    fontWeight: "700",
  },

  budgetRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E8EEEA",
  },

  budgetLabel: {
    color: "#46564E",
    fontSize: 14,
    flex: 1,
    marginRight: 12,
  },

  dayTitle: {
    color: "#172B26",
    fontSize: 21,
    fontWeight: "800",
  },

  dayPart: {
    color: "#176B58",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 15,
    marginBottom: 10,
  },

  activityCard: {
    backgroundColor: "#F3F7F4",
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    gap: 6,
  },

  activityName: {
    color: "#172B26",
    fontSize: 16,
    fontWeight: "700",
  },

  activityTime: {
    color: "#176B58",
    fontSize: 13,
    fontWeight: "700",
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  loadingCard: {
    alignItems: "center",
    padding: 40,
    gap: 16,
  },

  errorText: {
    color: "#B34B45",
    fontSize: 15,
  },

  primaryButton: {
    backgroundColor: "#176B58",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 10,
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
