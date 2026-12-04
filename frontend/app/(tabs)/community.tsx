import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Image,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  getCommunityPosts,
  type Post,
} from '../../services/api';

import { getAuthToken } from '../../services/authStorage';

export default function Community() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [failedImages, setFailedImages] = useState<
    Record<string, boolean>
  >({});

  const [failedAvatars, setFailedAvatars] = useState<
    Record<string, boolean>
  >({});

  const requestId = useRef(0);

  // LOAD PUBLIC POSTS
  const loadPosts = useCallback(async (refresh = false) => {
    const currentRequest = ++requestId.current;

    try {
      setError('');

      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const token = await getAuthToken();

      if (!token) {
        throw new Error('Please log in to view community posts.');
      }

      const communityPosts = await getCommunityPosts(token);

      if (currentRequest !== requestId.current) {
        return;
      }

      // Additional frontend visibility check.
      // Backend authorization remains the primary protection.
      const publicPosts = communityPosts.filter(
        (post) => post.visibility === 'public'
      );

      setPosts(publicPosts);
      setFailedImages({});
      setFailedAvatars({});
    } catch (err) {
      if (currentRequest !== requestId.current) {
        return;
      }

      setPosts([]);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load community posts.'
      );
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // REFRESH WHEN COMMUNITY TAB OPENS
  useFocusEffect(
    useCallback(() => {
      setPosts([]);
      loadPosts();

      return () => {
        requestId.current += 1;
      };
    }, [loadPosts])
  );

  // FORMAT PUBLICATION DATE
  function formatDate(date: string) {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return '';
    }

    return parsedDate.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadPosts(true)}
            tintColor="#176B58"
            colors={['#176B58']}
          />
        }
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>
              TRAVEL TOGETHER
            </Text>

            <Text style={styles.title}>
              Community
            </Text>

            <Text style={styles.subtitle}>
              Discover inspiration from fellow travelers.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.createButton}
            onPress={() => router.push('/create-post')}
            accessibilityLabel="Create a post"
          >
            <Ionicons
              name="add"
              size={26}
              color="white"
            />
          </TouchableOpacity>
        </View>

        {/* INTRODUCTION */}
        <View style={styles.banner}>
          <Ionicons
            name="earth-outline"
            size={36}
            color="white"
          />

          <Text style={styles.bannerTitle}>
            The world is waiting.
          </Text>

          <Text style={styles.bannerText}>
            Explore new destinations, discover travel
            experiences, and find inspiration for your
            next adventure.
          </Text>
        </View>

        {/* COMMUNITY FEED HEADER */}
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              Travel Inspiration
            </Text>

            <Text style={styles.sectionSubtitle}>
              Discover public posts from the community.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={() => loadPosts(true)}
            disabled={loading || refreshing}
            accessibilityLabel="Refresh community posts"
          >
            <Ionicons
              name="refresh-outline"
              size={23}
              color="#176B58"
            />
          </TouchableOpacity>
        </View>

        {/* LOADING STATE */}
        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator
              size="large"
              color="#176B58"
            />

            <Text style={styles.emptyText}>
              Loading travel inspiration...
            </Text>
          </View>
        ) : error ? (

          /* ERROR STATE */
          <View style={styles.emptyCard}>
            <Ionicons
              name="alert-circle-outline"
              size={36}
              color="#B54747"
            />

            <Text style={styles.emptyTitle}>
              Something went wrong
            </Text>

            <Text style={styles.emptyText}>
              {error}
            </Text>

            <TouchableOpacity
              style={styles.shareButton}
              onPress={() => loadPosts()}
            >
              <Text style={styles.shareButtonText}>
                Try Again
              </Text>
            </TouchableOpacity>
          </View>
        ) : posts.length === 0 ? (

          /* EMPTY STATE */
          <View style={styles.emptyCard}>
            <View style={styles.iconCircle}>
              <Ionicons
                name="images-outline"
                size={32}
                color="#176B58"
              />
            </View>

            <Text style={styles.emptyTitle}>
              No travel stories yet
            </Text>

            <Text style={styles.emptyText}>
              Be the first to share a travel experience
              with the VAYCAY community.
            </Text>

            <TouchableOpacity
              style={styles.shareButton}
              onPress={() => router.push('/create-post')}
            >
              <Text style={styles.shareButtonText}>
                + Create a Post
              </Text>
            </TouchableOpacity>
          </View>
        ) : (

          /* PUBLIC POSTS */
          <View style={styles.feed}>
            <Text style={styles.postCount}>
              {posts.length}{' '}
              {posts.length === 1 ? 'story' : 'stories'}
            </Text>

            {posts.map((post) => (
              <View
                key={post.id}
                style={styles.postCard}
              >
                {/* POST HEADER */}
                <View style={styles.postHeader}>
                  <View style={styles.avatar}>
                  {post.author?.profilePicture &&
                  !failedAvatars[post.userId] ? (
                    <Image
                      source={{ uri: post.author.profilePicture }}
                      style={styles.avatarImage}
                      resizeMode="cover"
                      onError={() =>
                        setFailedAvatars(current => ({
                          ...current,
                          [post.userId]: true,
                        }))
                      }
                    />
                  ) : (
                    <Ionicons
                      name="person-outline"
                      size={22}
                      color="#176B58"
                    />
                  )}
                </View>

                  <View style={styles.authorInfo}>
                    <TouchableOpacity
                      disabled={!post.author?.username}
                      accessibilityRole="button"
                      accessibilityLabel="View traveler profile"
                      onPress={() =>
                        router.push({
                          pathname: '/user/[id]',
                          params: {
                            id: post.userId,
                          },
                        })
                      }
                    >
                      <View style={styles.usernameRow}>
                        <Text style={styles.authorName}>
                          {post.author?.username
                            ? `@${post.author.username}`
                            : 'VAYCAY Traveler'}
                        </Text>

                        {post.author?.username && (
                          <Ionicons
                            name="chevron-forward"
                            size={15}
                            color="#176B58"
                          />
                        )}
                      </View>
                    </TouchableOpacity>

                    {post.location ? (
                      <View style={styles.locationRow}>
                        <Ionicons
                          name="location-outline"
                          size={14}
                          color="#68736F"
                        />

                        <Text style={styles.locationText}>
                          {post.location}
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.locationText}>
                        Travel experience
                      </Text>
                    )}
                  </View>

                  <View style={styles.publicBadge}>
                    <Ionicons
                      name="globe-outline"
                      size={15}
                      color="#176B58"
                    />

                    <Text style={styles.publicText}>
                      Public
                    </Text>
                  </View>
                </View>

                {/* POST IMAGE */}
                {post.mediaUrls?.[0] &&
                !failedImages[post.id] ? (
                  <Image
                    source={{
                      uri: post.mediaUrls[0],
                    }}
                    style={styles.postImage}
                    resizeMode="cover"
                    onError={() =>
                      setFailedImages((current) => ({
                        ...current,
                        [post.id]: true,
                      }))
                    }
                  />
                ) : (
                  <View style={styles.imageFallback}>
                    <Ionicons
                      name="image-outline"
                      size={40}
                      color="#176B58"
                    />

                    <Text style={styles.emptyText}>
                      Photo unavailable
                    </Text>
                  </View>
                )}

                {/* POST CONTENT */}
                <View style={styles.postContent}>
                  <Text style={styles.caption}>
                    {post.caption}
                  </Text>

                  <Text style={styles.date}>
                    {formatDate(post.createdAt)}
                  </Text>
                </View>

                {/* DESTINATION INFORMATION */}
                {post.location ? (
                  <View style={styles.destinationSection}>
                    <View style={styles.destinationIcon}>
                      <Ionicons
                        name="map-outline"
                        size={23}
                        color="#176B58"
                      />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.destinationLabel}>
                        FEATURED DESTINATION
                      </Text>

                      <Text style={styles.destinationName}>
                        {post.location}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAF9',
  },

  container: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 120,
    width: '100%',
    maxWidth: 850,
    alignSelf: 'center',
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },

  headerText: {
    flex: 1,
  },

  eyebrow: {
    color: '#176B58',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 5,
  },

  title: {
    fontSize: 34,
    fontWeight: '800',
    color: '#172B26',
  },

  subtitle: {
    color: '#68736F',
    fontSize: 14,
    marginTop: 5,
  },

  createButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#176B58',
    justifyContent: 'center',
    alignItems: 'center',
  },

  banner: {
    backgroundColor: '#176B58',
    borderRadius: 22,
    padding: 25,
    marginBottom: 30,
  },

  bannerTitle: {
    color: 'white',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 15,
  },

  bannerText: {
    color: '#D5E8E0',
    fontSize: 15,
    lineHeight: 23,
    marginTop: 10,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },

  sectionTitle: {
    color: '#172B26',
    fontSize: 25,
    fontWeight: '800',
  },

  sectionSubtitle: {
    color: '#718079',
    fontSize: 14,
    marginTop: 5,
  },

  refreshButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E6EFE9',
    justifyContent: 'center',
    alignItems: 'center',
  },

  emptyCard: {
    backgroundColor: '#EEF3F0',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E1EAE4',
  },

  iconCircle: {
    width: 65,
    height: 65,
    borderRadius: 33,
    backgroundColor: '#D9E9DF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#172B26',
    marginTop: 8,
  },

  emptyText: {
    fontSize: 14,
    color: '#617169',
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 10,
  },

  shareButton: {
    backgroundColor: '#176B58',
    borderRadius: 24,
    paddingVertical: 13,
    paddingHorizontal: 24,
    marginTop: 20,
  },

  shareButtonText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },

  feed: {
    gap: 20,
  },

  postCount: {
    color: '#718079',
    fontSize: 13,
    fontWeight: '600',
  },

  postCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E1EAE4',
    overflow: 'hidden',
  },

  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E1EDE6',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },

  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },

  authorInfo: {
    flex: 1,
  },

  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  authorName: {
    color: '#176B58',
    fontSize: 15,
    fontWeight: '700',
  },

  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },

  locationText: {
    color: '#68736F',
    fontSize: 12,
    flexShrink: 1,
  },

  publicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F1EA',
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 5,
  },

  publicText: {
    color: '#176B58',
    fontSize: 11,
    fontWeight: '600',
  },

  postImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#E6EFE9',
  },

  imageFallback: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#E6EFE9',
    justifyContent: 'center',
    alignItems: 'center',
  },

  postContent: {
    padding: 18,
  },

  caption: {
    color: '#172B26',
    fontSize: 15,
    lineHeight: 23,
  },

  date: {
    color: '#89958E',
    fontSize: 12,
    marginTop: 12,
  },

  destinationSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 14,
    backgroundColor: '#F0F6F2',
    borderRadius: 14,
  },

  destinationIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#DCEBE2',
    justifyContent: 'center',
    alignItems: 'center',
  },

  destinationLabel: {
    color: '#176B58',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },

  destinationName: {
    color: '#172B26',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
});