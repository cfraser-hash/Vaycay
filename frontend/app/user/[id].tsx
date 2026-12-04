import { Ionicons } from '@expo/vector-icons';
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
} from 'expo-router';

import { useCallback, useState } from 'react';

import {
  ActivityIndicator,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  getPublicProfile,
  type Post,
  type PublicProfile,
} from '../../services/api';

import { getAuthToken } from '../../services/authStorage';

export default function PublicProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [profile, setProfile] =
    useState<PublicProfile | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPost, setSelectedPost] =
    useState<Post | null>(null);

  const [reload, setReload] = useState(0);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // LOAD PUBLIC PROFILE
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadProfile() {
        try {
          setLoading(true);
          setError('');
          setProfile(null);
          setSelectedPost(null);
          setAvatarFailed(false);

          if (!id) {
            throw new Error('Invalid user profile.');
          }

          const token = await getAuthToken();

          if (!token) {
            throw new Error('Please log in first.');
          }

          const data = await getPublicProfile(token, id);

          if (!active) return;

          // Additional frontend privacy check
          const publicPosts = data.posts.filter(
            (post) => post.visibility === 'public'
          );

          setProfile({
            ...data,
            posts: publicPosts,
            postsCount: publicPosts.length,
          });

        } catch (err) {
          if (!active) return;

          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load profile.'
          );

        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }

      loadProfile();

      return () => {
        active = false;
      };
    }, [id, reload])
  );

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/community');
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={goBack}
          accessibilityLabel="Back to Community"
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color="#176B58"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Traveler Profile
        </Text>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setReload((value) => value + 1)}
          disabled={loading}
          accessibilityLabel="Refresh profile"
        >
          <Ionicons
            name="refresh-outline"
            size={23}
            color="#176B58"
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator
            size="large"
            color="#176B58"
          />

          <Text style={styles.subtitle}>
            Loading traveler profile...
          </Text>
        </View>

      ) : error || !profile ? (
        <View style={styles.center}>
          <Ionicons
            name="person-circle-outline"
            size={65}
            color="#176B58"
          />

          <Text style={styles.username}>
            Profile unavailable
          </Text>

          <Text style={styles.subtitle}>
            {error || 'Unable to retrieve this profile.'}
          </Text>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setReload((value) => value + 1)}
          >
            <Text style={styles.actionText}>
              Try Again
            </Text>
          </TouchableOpacity>
        </View>

      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
        >
          {/* PROFILE INFORMATION */}
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              {profile.profilePicture && !avatarFailed ? (
                <Image
                  source={{ uri: profile.profilePicture }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <Ionicons name="person-outline" size={45} color="#176B58" />
              )}
            </View>

            <Text style={styles.username}>
              @{profile.username}
            </Text>

            <Text style={styles.subtitle}>
              VAYCAY Traveler
            </Text>

            <View style={styles.stats}>
              <Text style={styles.statNumber}>
                {profile.postsCount}
              </Text>

              <Text style={styles.statLabel}>
                Public Posts
              </Text>
            </View>
          </View>

          {/* PUBLIC POSTS */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Travel Memories
            </Text>

            <Text style={styles.subtitle}>
              Explore this traveler's public adventures.
            </Text>
          </View>

          {profile.posts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name="images-outline"
                size={40}
                color="#176B58"
              />

              <Text style={styles.subtitle}>
                No public posts yet.
              </Text>
            </View>
          ) : (
            <View style={styles.gallery}>
              {profile.posts.map((post) => (
                <TouchableOpacity
                  key={post.id}
                  style={styles.galleryItem}
                  onPress={() => setSelectedPost(post)}
                  accessibilityLabel="View travel post"
                >
                  {post.mediaUrls?.[0] ? (
                    <Image
                      source={{ uri: post.mediaUrls[0] }}
                      style={styles.galleryImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <Ionicons
                        name="image-outline"
                        size={30}
                        color="#176B58"
                      />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* VIEW SELECTED POST */}
      <Modal
        visible={selectedPost !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPost(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalUsername}>
                @{profile?.username}
              </Text>

              <TouchableOpacity
                onPress={() => setSelectedPost(null)}
                accessibilityLabel="Close post"
              >
                <Ionicons
                  name="close"
                  size={26}
                  color="#172B26"
                />
              </TouchableOpacity>
            </View>

            <ScrollView>
              {selectedPost?.mediaUrls?.[0] && (
                <Image
                  source={{
                    uri: selectedPost.mediaUrls[0],
                  }}
                  style={styles.modalImage}
                  resizeMode="contain"
                />
              )}

              <View style={styles.modalContent}>
                {!!selectedPost?.location && (
                  <View style={styles.locationRow}>
                    <Ionicons
                      name="location-outline"
                      size={18}
                      color="#176B58"
                    />

                    <Text style={styles.location}>
                      {selectedPost.location}
                    </Text>
                  </View>
                )}

                <Text style={styles.caption}>
                  {selectedPost?.caption}
                </Text>

                {selectedPost?.createdAt && (
                  <Text style={styles.date}>
                    {new Date(
                      selectedPost.createdAt
                    ).toLocaleDateString('en-US', {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </Text>
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAF9',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E1EAE4',
    backgroundColor: '#FFFFFF',
  },

  headerTitle: {
    color: '#172B26',
    fontSize: 19,
    fontWeight: '700',
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E6EFE9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  container: {
    padding: 20,
    paddingBottom: 50,
    width: '100%',
    maxWidth: 850,
    alignSelf: 'center',
  },

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 25,
    gap: 15,
  },

  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E1EAE4',
  },

  avatar: {
    width: 95,
    height: 95,
    borderRadius: 48,
    backgroundColor: '#E1EDE6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    overflow: 'hidden',
  },

  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 48,
  },

  username: {
    fontSize: 25,
    fontWeight: '800',
    color: '#172B26',
    textAlign: 'center',
  },

  subtitle: {
    color: '#68736F',
    fontSize: 14,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 21,
  },

  stats: {
    marginTop: 25,
    alignItems: 'center',
  },

  statNumber: {
    color: '#176B58',
    fontSize: 28,
    fontWeight: '800',
  },

  statLabel: {
    color: '#68736F',
    fontSize: 13,
    marginTop: 4,
  },

  sectionHeader: {
    marginTop: 28,
    marginBottom: 18,
  },

  sectionTitle: {
    color: '#172B26',
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
  },

  gallery: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },

  galleryItem: {
    width: '32%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#E1EDE6',
  },

  galleryImage: {
    width: '100%',
    height: '100%',
  },

  imagePlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  emptyCard: {
    backgroundColor: '#EEF3F0',
    padding: 30,
    borderRadius: 18,
    alignItems: 'center',
  },

  actionButton: {
    backgroundColor: '#176B58',
    paddingHorizontal: 25,
    paddingVertical: 13,
    borderRadius: 20,
  },

  actionText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  modalCard: {
    width: '100%',
    maxWidth: 600,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
  },

  modalUsername: {
    color: '#176B58',
    fontSize: 16,
    fontWeight: '700',
  },

  modalImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#EEF3F0',
  },

  modalContent: {
    padding: 20,
  },

  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },

  location: {
    color: '#176B58',
    fontWeight: '600',
    fontSize: 14,
    flexShrink: 1,
  },

  caption: {
    color: '#172B26',
    fontSize: 15,
    lineHeight: 23,
  },

  date: {
    color: '#89958E',
    fontSize: 12,
    marginTop: 15,
  },
});