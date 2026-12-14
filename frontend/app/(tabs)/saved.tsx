import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  getFavorites,
  getSavedTrips,
  removeFavorite,
  unsaveTrip,
  type SavedTrip,
} from '../../services/api';

import { getAuthToken } from '../../services/authStorage';

type SavedAttraction = {
  id: string;
  name: string;
  address?: string;
  category?: string;
  distance?: number | null;
};

export default function SavedScreen() {
  console.log("Saved screen opened");
  const [attractions, setAttractions] = useState<SavedAttraction[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState('');
  const [removingTripId, setRemovingTripId] = useState<string | null>(null);
  
  // Load saved attractions whenever this screen opens
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadFavorites() {
        try {
          setLoading(true);

          const token = await getAuthToken();

          if (!token) {
            Alert.alert('Login required', 'Please log in to view saved items.');
            return;
          }

          const favorites = await getFavorites(token);

          if (active) {
            setAttractions(favorites);
          }
        } catch (error) {
          console.error('Unable to load saved attractions:', error);

          if (active) {
            Alert.alert(
              'Unable to load saved items',
              error instanceof Error
                ? error.message
                : 'Please try again.'
            );
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }

      loadFavorites();

      return () => {
        active = false;
      };
    }, [])
  );

  // Load saved trips whenever this screen opens
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadSavedTrips() {
        try {
          setTripsLoading(true);
          setTripsError('');
          setSavedTrips([]);

          const token = await getAuthToken();

          if (!token) {
            throw new Error('Please log in to view saved trips.');
          }

          const trips = await getSavedTrips(token);

          if (active) {
            setSavedTrips(trips);
          }

        } catch (error) {
          if (active) {
            setTripsError(
              error instanceof Error
                ? error.message
                : 'Unable to load saved trips.'
            );
          }
        } finally {
          if (active) {
            setTripsLoading(false);
          }
        }
      }

      loadSavedTrips();

      return () => {
        active = false;
      };
    }, [])
  );



  // Remove an attraction from saved items
  const handleRemove = async (id: string) => {
    try {
      setRemovingId(id);

      const token = await getAuthToken();

      if (!token) {
        Alert.alert('Login required', 'Please log in again.');
        return;
      }

      await removeFavorite(token, id);

      setAttractions((current) =>
        current.filter((attraction) => attraction.id !== id)
      );
    } catch (error) {
      Alert.alert(
        'Unable to remove attraction',
        error instanceof Error
          ? error.message
          : 'Please try again.'
      );
    } finally {
      setRemovingId(null);
    }
  };


  // Remove a trip from saved items
  const handleRemoveTrip = async (tripId: string) => {
    console.log("Remove button pressed:", tripId);

    if (removingTripId) return;

    try {
      setRemovingTripId(tripId);
      setTripsError('');

      const token = await getAuthToken();

      if (!token) {
        throw new Error('Please log in again.');
      }

      console.log("Sending remove request:", tripId);

      const result = await unsaveTrip(token, tripId);

      console.log("Remove response:", result);

      setSavedTrips(current =>
        current.filter(trip => trip._id !== tripId)
      );

      console.log("Saved trips state updated.");

    } catch (error) {
      console.error("Remove trip failed:", error);

      setTripsError(
        error instanceof Error
          ? error.message
          : 'Unable to remove saved trip.'
      );
    } finally {
      setRemovingTripId(null);
    }
  };


  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* HEADER */}
      <View style={styles.header}>

        <Text style={styles.title}>Saved</Text>

        <Text style={styles.subtitle}>
          Your favorite places and future adventures
        </Text>
      </View>

      {/* SAVED ATTRACTIONS */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Saved Attractions</Text>
          <Text style={styles.sectionSubtitle}>
            Places you want to explore
          </Text>
        </View>

        <Text style={styles.count}>{attractions.length}</Text>
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#176B58"
          style={styles.loader}
        />
      ) : attractions.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>♡</Text>
          <Text style={styles.emptyTitle}>No saved attractions yet</Text>
          <Text style={styles.emptyText}>
            Explore destinations and save places you'd like to visit.
          </Text>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/(tabs)')}
          >
            <Text style={styles.actionButtonText}>Explore Attractions</Text>
          </TouchableOpacity>
        </View>
      ) : (
        attractions.map((attraction) => (
          <View key={attraction.id} style={styles.attractionCard}>
            <View style={styles.attractionInfo}>
              <Text style={styles.attractionName}>
                {attraction.name}
              </Text>

              {!!attraction.address && (
                <Text style={styles.address}>
                  {attraction.address}
                </Text>
              )}

              {!!attraction.category && (
                <Text style={styles.category}>
                  {attraction.category}
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => handleRemove(attraction.id)}
              disabled={removingId === attraction.id}
            >
              <Text style={styles.removeText}>
                {removingId === attraction.id ? 'Removing...' : 'Remove'}
              </Text>
            </TouchableOpacity>
          </View>
        ))
      )}
      
      {/* SAVED TRIPS */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Saved Trips</Text>

          <Text style={styles.sectionSubtitle}>
            Your planned adventures
          </Text>
        </View>

        <Text style={styles.count}>
          {tripsLoading ? '—' : savedTrips.length}
        </Text>
      </View>

      {!!tripsError && (
        <Text style={styles.tripError}>
          {tripsError}
        </Text>
      )}

      {tripsLoading ? (
        <ActivityIndicator
          size="large"
          color="#176B58"
          style={styles.loader}
        />
      ) : savedTrips.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>✈</Text>

          <Text style={styles.emptyTitle}>
            {tripsError
              ? 'Unable to display saved trips'
              : 'No saved trips yet'}
          </Text>

          <Text style={styles.emptyText}>
            Generate and save an itinerary to start
            planning your next adventure.
          </Text>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/create-trip')}
          >
            <Text style={styles.actionButtonText}>
              Plan a Trip
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        savedTrips.map(trip => (
          <View key={trip._id} style={styles.tripCard}>

            <View style={styles.tripCardHeader}>
              <View style={styles.tripIconCircle}>
                <Text style={styles.tripIcon}>✈</Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.tripTitle}>
                  {trip.title || trip.destination}
                </Text>

                <Text style={styles.address}>
                  {trip.destination}
                  {trip.country ? `, ${trip.country}` : ''}
                </Text>
              </View>
            </View>

            <View style={styles.tripDetails}>
              <Text style={styles.tripDetailText}>
                Departure: {String(trip.startDate || '').slice(0, 10)}
              </Text>

              <Text style={styles.tripDetailText}>
                Return: {String(trip.endDate || '').slice(0, 10)}
              </Text>

              <Text style={styles.tripBudget}>
                Budget: ${Number(trip.budget || 0).toLocaleString()}
              </Text>

              <Text style={styles.tripPrivacy}>
                Private trip
              </Text>
            </View>

            <TouchableOpacity
              style={styles.viewTripButton}
              onPress={() =>
                router.push({
                  pathname: "/trip-details",
                  params: { id: trip._id },
                })
              }
            >
              <Text style={styles.viewTripButtonText}>
                View Trip Details →
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.removeTripButton}
              disabled={removingTripId !== null}
              onPress={() => handleRemoveTrip(trip._id)}
            >
              <Text style={styles.removeText}>
                {removingTripId === trip._id
                  ? 'Removing...'
                  : 'Remove from Saved'}
              </Text>
            </TouchableOpacity>
          </View>
        ))
      )}
      <View style ={styles.bottomSpace} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAF9',
  },

  content: {
    paddingHorizontal: 22,
    paddingTop: 55,
    paddingBottom: 30,
  },

  header: {
    marginBottom: 30,
  },

  backButton: {
    color: '#176B58',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 20,
  },

  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#172B26',
  },

  subtitle: {
    fontSize: 14,
    color: '#718079',
    marginTop: 7,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    marginTop: 10,
  },

  sectionTitle: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#172B26',
  },

  sectionSubtitle: {
    fontSize: 13,
    color: '#718079',
    marginTop: 4,
  },

  count: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#176B58',
    backgroundColor: '#E3EFE8',
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },

  loader: {
    marginVertical: 45,
  },

  attractionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 17,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8EEEA',
  },

  attractionInfo: {
    flex: 1,
    paddingRight: 10,
  },

  attractionName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#172B26',
  },

  address: {
    fontSize: 13,
    color: '#718079',
    marginTop: 5,
  },

  category: {
    fontSize: 12,
    color: '#176B58',
    marginTop: 7,
    textTransform: 'capitalize',
  },

  removeButton: {
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 12,
    backgroundColor: '#FCEDEC',
  },

  removeText: {
    color: '#B34B45',
    fontSize: 12,
    fontWeight: '600',
  },

  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#EEF3F0',
    borderRadius: 18,
    padding: 28,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: '#E1EAE4',
  },

  emptyIcon: {
    fontSize: 36,
    color: '#176B58',
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#172B26',
    textAlign: 'center',
  },

  emptyText: {
    fontSize: 13,
    color: '#718079',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
  },

  actionButton: {
    backgroundColor: '#176B58',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 22,
    marginTop: 18,
  },

  actionButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },

  bottomSpace: {
    height: 90,
  },
  tripCard: {
    backgroundColor: 'white',
    borderRadius: 18,
    padding: 18,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#E8EEEA',
  },
  tripCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  tripIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#D9E9DF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tripIcon: {
    fontSize: 26,
    color: '#176B58',
  },
  tripTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#172B26',
  },
  tripDetails: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#E8EEEA',
    gap: 7,
  },
  tripDetailText: {
    fontSize: 14,
    color: '#718079',
  },
  tripBudget: {
    fontSize: 15,
    fontWeight: '700',
    color: '#176B58',
    marginTop: 4,
  },
  tripPrivacy: {
    fontSize: 12,
    color: '#718079',
  },
  removeTripButton: {
    alignItems: 'center',
    backgroundColor: '#FCEDEC',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 16,
  },
  tripError: {
    color: '#B34B45',
    fontSize: 14,
    marginBottom: 12,
  },
  viewTripButton: {
    backgroundColor: '#176B58',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },

  viewTripButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
