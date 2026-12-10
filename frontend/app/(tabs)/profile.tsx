import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageSourcePropType,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import {
  deletePost,
  getFavorites,
  getMyPosts,
  getProfile,
  getSavedTrips,
  updatePost,
  updateProfile,
  uploadProfileImage,
  type Post,
  type SavedTrip
} from '../../services/api';
import { getAuthToken } from '../../services/authStorage';

export default function Profile() {
  // User profile information
  const [user, setUser] = useState<{
    name: string;
    username: string;
    bio: string;
    profilePicture: ImageSourcePropType;
    coverPhoto: ImageSourcePropType;
    trips: number;
    saved: number;
}>({
    name: 'Your Name',
    username: 'username',
    bio: 'Tell people a little about yourself.',
    profilePicture: require('@/assets/images/profile-picture.png'),
    coverPhoto: require('@/assets/images/profile-cover.png'),
    trips: 0,
    saved: 0,
});

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(user.name);
  const [editUsername, setEditUsername] = useState(user.username);
  const [editBio, setEditBio] = useState(user.bio);
  const [saving, setSaving] = useState(false);
  const [pendingPhoto, setPendingPhoto] =
    useState<ImagePicker.ImagePickerAsset | null>(null);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState('');
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [editingPost, setEditingPost] = useState(false);
  const [postCaptionDraft, setPostCaptionDraft] = useState('');
  const [postLocationDraft, setPostLocationDraft] = useState('');
  const [postVisibilityDraft, setPostVisibilityDraft] = useState<Post['visibility']>('private');
  const [savingPost, setSavingPost] = useState(false);
  const [editPostError, setEditPostError] = useState('');
  const [deletingPost, setDeletingPost] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [refreshPosts, setRefreshPosts] = useState(0);
  const [myTrips, setMyTrips] = useState<SavedTrip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState("");

  // LOAD THE AUTHENTICATED USER'S POSTS ON EVERY PROFILE VISIT
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setPosts([]);
      setSelectedPost(null);
      setEditingPost(false);
      setConfirmDelete(false);
      setDeleteError('');
      setEditPostError('');
      setFailedImages({});
      setPostsLoading(true);
      setPostsError('');

      async function loadPosts() {
        try {
          const token = await getAuthToken();
          if (!token) throw new Error('Please log in again.');
          const result = await getMyPosts(token);
          if (active) setPosts(result);
        } catch (error) {
          if (active) {
            setPostsError(error instanceof Error ? error.message : 'Unable to load posts.');
          }
        } finally {
          if (active) setPostsLoading(false);
        }
      }
      void loadPosts();
      return () => { active = false; };
    }, [refreshPosts])
  );

  // LOAD SAVED ATTRACTIONS WHEN PROFILE OPENS
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadSavedCount() {
        try {
          const token = await getAuthToken();

          if (!token) {
            console.log('No authentication token found.');
            return;
          }

          const favorites = await getFavorites(token);

          if (active) {
            setUser((currentUser) => ({
              ...currentUser,
              saved: favorites.length,
            }));
          }
        } catch (error) {
          console.error('Unable to load saved attractions:', error);
        }
      }

      loadSavedCount();

      return () => {
        active = false;
      };
    }, [])
  );

  // LOAD USER PROFILE FROM DATABASE
  useEffect(() => {
    async function loadProfile() {
      try {
        const token = await getAuthToken();

        if (!token) {
          console.log('No authentication token found.');
          return;
        }

        const data = await getProfile(token);

        if (data.success && data.user) {
          const profile = data.user;

          setUser((currentUser) => ({
            ...currentUser,
            name: `${profile.firstName} ${profile.lastName}`,
            username: profile.username,
            bio: profile.bio || '',
            profilePicture: profile.profilePicture
              ? { uri: profile.profilePicture}
              : currentUser.profilePicture,

            coverPhoto: profile.coverPhoto
              ? { uri: profile.coverPhoto}
              : currentUser.coverPhoto, 
          }));
        }
      } catch (error) {
        console.error('Unable to load profile:', error);
      }
    }

    loadProfile();
  }, []);

  // SAVE PROFILE CHANGES TO DATABASE
  const saveProfile = async () => {
    if (saving) return;

    if (!editName.trim() || !editUsername.trim()) {
      Alert.alert(
        'Missing information',
        'Please enter your name and username.'
      );
      return;
    }

    // Separate first and last names
    const nameParts = editName.trim().split(/\s+/);

    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ');

    if (!lastName) {
      Alert.alert(
        'Missing information',
        'Please enter both your first and last name.'
      );
      return;
    }

    try {
      setSaving(true);

      // Retrieve authentication token
      const token = await getAuthToken();

      if (!token) {
        Alert.alert('Error', 'Please log in again.');
        return;
      }

      // Send updated profile information to backend
      const result = await updateProfile(token, {
        firstName,
        lastName,
        username: editUsername.trim().replace(/^@/, ''),
        bio: editBio.trim(),
      });

      if (result.success && result.user) {
        // Update the profile displayed on screen
        setUser((currentUser) => ({
          ...currentUser,
          name: `${result.user.firstName} ${result.user.lastName}`,
          username: result.user.username,
          bio: result.user.bio || '',
        }));

        setEditing(false);

        Alert.alert(
          'Profile updated',
          'Your profile has been saved successfully!'
        );
      } else {
        Alert.alert('Update failed', 'Unable to update your profile.');
      }
    } catch (error) {
      Alert.alert(
        'Update failed',
        error instanceof Error
          ? error.message
          : 'Unable to update your profile.'
      );
    } finally {
      setSaving(false);
    }
  };

    // UPLOAD AND SAVE SELECTED PHOTO
    const saveSelectedPhoto = async (
      asset: ImagePicker.ImagePickerAsset,
      photoType: 'profile' | 'cover',
      shareProfilePicture = false
    ) => {
      if (uploadingPhoto) return;

      try {
        setUploadingPhoto(true);

        const token = await getAuthToken();

        if (!token) {
          throw new Error('Please log in again.');
        }

        const imageUrl = await uploadProfileImage(
          token,
          asset,
          photoType,
          shareProfilePicture
        );

        setUser(currentUser => ({
          ...currentUser,
          [photoType === 'profile'
            ? 'profilePicture'
            : 'coverPhoto']: {
            uri: imageUrl,
          },
        }));

        setPendingPhoto(null);

        Alert.alert(
          'Photo saved!',
          photoType === 'profile'
            ? 'Your profile picture has been updated.'
            : 'Your cover photo has been updated.'
        );

      } catch (error) {
        console.error('Photo upload error:', error);

        Alert.alert(
          'Upload failed',
          error instanceof Error
            ? error.message
            : 'Unable to save your photo.'
        );
      } finally {
        setUploadingPhoto(false);
      }
    };

// SELECT PROFILE OR COVER PHOTO
const selectPhoto = async (
  photoType: 'profile' | 'cover'
) => {
  if (uploadingPhoto) return;

  try {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        'Permission required',
        'Please allow photo library access.'
      );
      return;
    }

    const result =
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: photoType === 'profile'
          ? [1, 1]
          : [16, 9],
        quality: 0.8,
        exif: false,
      });

    if (result.canceled || !result.assets?.length) {
      return;
    }

    if (photoType === 'profile') {
      setPendingPhoto(result.assets[0]);
    } else {
      await saveSelectedPhoto(
        result.assets[0],
        'cover'
      );
    }

  } catch (error) {
    Alert.alert(
      'Photo selection failed',
      error instanceof Error
        ? error.message
        : 'Unable to select photo.'
    );
  }
};
  const closePost = () => {
    if (savingPost || deletingPost) return;
    setSelectedPost(null);
    setEditingPost(false);
    setConfirmDelete(false);
    setDeleteError('');
    setEditPostError('');
  };

  const startEditPost = () => {
    if (!selectedPost || deletingPost) return;
    setPostCaptionDraft(selectedPost.caption);
    setPostLocationDraft(selectedPost.location || '');
    setPostVisibilityDraft(selectedPost.visibility === 'public' ? 'public' : 'private');
    setConfirmDelete(false);
    setDeleteError('');
    setEditPostError('');
    setEditingPost(true);
  };

  const handleSavePost = async () => {
    if (!selectedPost || savingPost || deletingPost) return;
    const caption = postCaptionDraft.trim();
    const location = postLocationDraft.trim();
    if (!caption || caption.length > 500 || location.length > 150) {
      setEditPostError('Enter a caption of 1–500 characters and a location of up to 150 characters.');
      return;
    }
    const postId = selectedPost.id;
    setSavingPost(true);
    setEditPostError('');
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Please log in again.');
      const updated = await updatePost(token, postId, {
        caption, location, visibility: postVisibilityDraft,
      });
      setPosts(current => current.map(post => post.id === postId ? updated : post));
      setSelectedPost(current => current?.id === postId ? updated : current);
      setFailedImages(current => ({ ...current, [postId]: false }));
      setEditingPost(false);
    } catch (error) {
      setEditPostError(error instanceof Error ? error.message : 'Unable to update post.');
    } finally {
      setSavingPost(false);
    }
  };

  const handleDeletePost = async () => {
  if (!selectedPost || deletingPost || savingPost || editingPost) return;

  const postId = selectedPost.id;

  try {
    setDeletingPost(true);
    setDeleteError('');

    const token = await getAuthToken();

    if (!token) {
      throw new Error('Please log in again.');
    }

    await deletePost(token, postId);

    setPosts(current =>
      current.filter(post => post.id !== postId)
    );

    setSelectedPost(null);
    setConfirmDelete(false);
    setRefreshPosts(current => current + 1);

  } catch (error) {
    setDeleteError(
      error instanceof Error
        ? error.message
        : 'Unable to delete post.'
    );
  } finally {
    setDeletingPost(false);
  }
};

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadMyTrips() {
        setTripsLoading(true);
        setTripsError("");
        setMyTrips([]);

        try {
          const token = await getAuthToken();

          if (!token) {
            throw new Error("Please log in again.");
          }

          const trips = await getSavedTrips(token);

          if (active) {
            setMyTrips(trips);
          }
        } catch (error) {
          if (active) {
            setTripsError(
              error instanceof Error
                ? error.message
                : "Unable to retrieve trips."
            );
          }
        } finally {
          if (active) {
            setTripsLoading(false);
          }
        }
      }

      loadMyTrips();

      return () => {
        active = false;
      };
    }, [])
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* COVER PHOTO */}
    <View style={styles.coverContainer}>
      <Image source={user.coverPhoto} style={styles.coverPhoto} />

      <TouchableOpacity
        style={styles.coverEditButton}
        onPress={() => selectPhoto('cover')}
      >
        <Text style={styles.coverEditText}>Edit Cover</Text>
      </TouchableOpacity>
    </View>

      {/* PROFILE PICTURE */}
      <View style={styles.profilePictureContainer}>
        <Image
          source={user.profilePicture}
          style={styles.profilePicture}
        />

        <TouchableOpacity
          style={styles.cameraButton}
          onPress={() => selectPhoto('profile')}
          accessibilityLabel="Change profile picture"
        >
          <Text style={styles.cameraText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* PROFILE INFORMATION */}
      <View style={styles.profileInfo}>
        <View style={styles.nameRow}>
          <View style={styles.userText}>
            <Text style={styles.name}>{user.name}</Text>
            <Text style={styles.username}>@{user.username}</Text>
          </View>

          <TouchableOpacity
            style={styles.editButton}
            onPress={() => {
              if (editing) {
                saveProfile();
              } else {
                setEditName(user.name);
                setEditUsername(user.username);
                setEditBio(user.bio);
                setEditing(true);
              }
            }}
            disabled={saving}
          >
            <Text style={styles.editText}>
              {saving
                ? 'Saving...'
                : editing
                  ? 'Save Profile'
                  : '✎ Edit Profile'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* EDIT PROFILE FORM */}
        {editing ? (
          <View style={styles.editForm}>
            <Text style={styles.inputLabel}>Name</Text>
            <TextInput
              style={styles.input}
              value={editName}
              onChangeText={setEditName}
              placeholder="Your name"
              placeholderTextColor="#89958F"
              maxLength={50}
            />

            <Text style={styles.inputLabel}>Username</Text>
            <TextInput
              style={styles.input}
              value={editUsername}
              onChangeText={setEditUsername}
              placeholder="username"
              placeholderTextColor="#89958F"
              autoCapitalize="none"
              maxLength={30}
            />

            <Text style={styles.inputLabel}>Bio</Text>
            <TextInput
              style={[styles.input, styles.bioInput]}
              value={editBio}
              onChangeText={setEditBio}
              placeholder="Tell people about yourself"
              placeholderTextColor="#89958F"
              multiline
              maxLength={160}
            />

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setEditing(false)}
              disabled={saving}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={styles.bio}>{user.bio}</Text>
        )}
      </View>

      {/* PROFILE STATS */}
      <View style={styles.stats}>
      <TouchableOpacity
        style={styles.stat}
        onPress={() => router.push("/(tabs)/saved")}
        accessibilityRole="button"
        accessibilityLabel="View saved trips"
      >
        <Text style={styles.statNumber}>
          {tripsLoading || tripsError ? "—" : myTrips.length}
        </Text>

        <Text style={styles.statLabel}>Trips</Text>
      </TouchableOpacity>

        <View style={styles.divider} />

        <View style={styles.stat}>
          <Text style={styles.statNumber}>{postsLoading || postsError ? '—' : posts.length}</Text>
          <Text style={styles.statLabel}>Posts</Text>
        </View>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.stat}
          onPress={() => router.push("/(tabs)/saved")}
          accessibilityRole="button"
          accessibilityLabel={`Saved items, ${user.saved} saved attractions`}
        >
          <Text style={styles.statNumber}>{user.saved}</Text>
          <Text style={styles.statLabel}>Saved</Text>
        </TouchableOpacity>
      </View>


      
      {/* MY POSTS */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>My Posts</Text>
          <Text style={styles.sectionSubtitle}>Your travel memories</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/create-post')}>
          <Text style={styles.seeAll}>+ Create Post</Text>
        </TouchableOpacity>
      </View>
      {postsLoading ? (
        <ActivityIndicator style={styles.postsLoading} color="#176B58" />
      ) : postsError ? (
        <View style={styles.emptyTrips}>
          <Text style={styles.emptyText}>{postsError}</Text>
          <TouchableOpacity onPress={() => setRefreshPosts(n => n + 1)}>
            <Text style={styles.seeAll}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : posts.length === 0 ? (
        <View style={styles.emptyTrips}>
          <Ionicons name="camera-outline" size={32} color="#176B58" />
          <Text style={styles.emptyTitle}>No posts yet</Text>
          <Text style={styles.emptyText}>Save a memory from your travels.</Text>
        </View>
      ) : (
        <View style={styles.postGrid}>
          {posts.map(post => (
            <TouchableOpacity key={post.id} style={styles.postTile}
              onPress={() => setSelectedPost(post)}
              accessibilityRole="button"
              accessibilityLabel={`View ${post.visibility} post: ${post.caption}`}>
              {post.mediaUrls?.[0] && !failedImages[post.id] ? (
                <Image source={{ uri: post.mediaUrls[0] }} style={styles.postImage}
                  onError={() => setFailedImages(current => ({ ...current, [post.id]: true }))} />
              ) : (
                <View style={styles.postPlaceholder}>
                  <Ionicons name="image-outline" size={28} color="#176B58" />
                  <Text style={styles.postPrivacy}>Photo unavailable</Text>
                </View>
              )}
              <View style={styles.postBadge}>
                <Ionicons name={post.visibility === 'public' ? 'globe-outline' : 'lock-closed-outline'} size={15} color="white" />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
      {/* PROFILE PHOTO CONFIRMATION */}
      <Modal
        visible={pendingPhoto !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!uploadingPhoto) {
            setPendingPhoto(null);
          }
        }}
      >
        <View style={styles.postModalBackdrop}>
          <View style={styles.postModalCard}>
            <View style={{ padding: 25, gap: 15 }}>

              <Text style={styles.sectionTitle}>
                Update Profile Picture
              </Text>

              {pendingPhoto && (
                <Image
                  source={{ uri: pendingPhoto.uri }}
                  style={{
                    width: 100,
                    height: 100,
                    borderRadius: 50,
                    alignSelf: 'center',
                  }}
                />
              )}

              <Text style={styles.sectionSubtitle}>
                Shared profile pictures appear beside your
                username in Community and on your traveler
                profile.
              </Text>

              <TouchableOpacity
                style={styles.savePostButton}
                disabled={uploadingPhoto}
                onPress={() => {
                  if (pendingPhoto) {
                    saveSelectedPhoto(
                      pendingPhoto,
                      'profile',
                      true
                    );
                  }
                }}
              >
                {uploadingPhoto ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.createTripText}>
                    Save & Share Picture
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                disabled={uploadingPhoto}
                onPress={() => {
                  if (pendingPhoto) {
                    saveSelectedPhoto(
                      pendingPhoto,
                      'profile',
                      false
                    );
                  }
                }}
              >
                <Text style={styles.cancelText}>
                  Save Without Sharing
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                disabled={uploadingPhoto}
                onPress={() => setPendingPhoto(null)}
              >
                <Text style={styles.cancelText}>
                  Cancel
                </Text>
              </TouchableOpacity>

            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={selectedPost !== null} transparent animationType="fade"
        onRequestClose={closePost}>
        <View style={styles.postModalBackdrop}>
          <View style={styles.postModalCard}>
            <ScrollView>
              <TouchableOpacity style={styles.postClose} onPress={closePost} disabled={savingPost || deletingPost} accessibilityLabel="Close post">
                <Ionicons name="close" size={26} color="#176B58" />
              </TouchableOpacity>
              {selectedPost && (
                <>
                  {selectedPost.mediaUrls?.[0] && !failedImages[selectedPost.id] ? (
                    <Image source={{ uri: selectedPost.mediaUrls[0] }} style={styles.postDetailImage} resizeMode="contain"
                      onError={() => setFailedImages(current => ({ ...current, [selectedPost.id]: true }))} />
                  ) : <Text style={styles.emptyText}>Photo unavailable. Reopen your profile to refresh.</Text>}
                  {editingPost ? (
                    <View style={styles.editForm}>
                      <Text style={styles.sectionTitle}>Edit Post</Text>
                      <Text style={styles.inputLabel}>Caption</Text>
                      <TextInput style={[styles.input, styles.bioInput]}
                        value={postCaptionDraft} onChangeText={setPostCaptionDraft}
                        maxLength={500} multiline editable={!savingPost} />
                      <Text style={styles.inputLabel}>Location (optional)</Text>
                      <TextInput style={styles.input} value={postLocationDraft}
                        onChangeText={setPostLocationDraft} maxLength={150}
                        placeholder="Destination" editable={!savingPost} />
                      <Text style={styles.inputLabel}>Visibility</Text>
                      {(['private', 'public'] as const).map(visibility => (
                        <TouchableOpacity key={visibility}
                          style={[styles.postVisibilityOption, postVisibilityDraft === visibility && styles.postVisibilitySelected]}
                          accessibilityRole="radio" accessibilityState={{ checked: postVisibilityDraft === visibility }}
                          disabled={savingPost} onPress={() => setPostVisibilityDraft(visibility)}>
                          <Ionicons name={visibility === 'private' ? 'lock-closed-outline' : 'globe-outline'} size={20} color="#176B58" />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.inputLabel}>{visibility === 'private' ? 'Private' : 'Public'}</Text>
                            <Text style={styles.sectionSubtitle}>{visibility === 'private' ? 'Only your account can request this post.' : 'Visible to other signed-in users.'}</Text>
                          </View>
                          {postVisibilityDraft === visibility && <Ionicons name="checkmark-circle" size={22} color="#176B58" />}
                        </TouchableOpacity>
                      ))}
                      {postVisibilityDraft === 'public' && <Text style={styles.sectionSubtitle}>Avoid sharing personal information or precise locations.</Text>}
                      {!!editPostError && <Text style={styles.deletePostText}>{editPostError}</Text>}
                      <TouchableOpacity style={styles.savePostButton} disabled={savingPost} onPress={handleSavePost}>
                        {savingPost ? <ActivityIndicator color="white" /> : <Text style={styles.createTripText}>Save Changes</Text>}
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.cancelButton} disabled={savingPost} onPress={() => { setEditingPost(false); setEditPostError(''); }}>
                        <Text style={styles.cancelText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <>
                  <Text style={styles.postPrivacy}>{selectedPost.visibility === 'public' ? 'Public post' : 'Private post'}</Text>
                  <Text style={styles.postCaption}>{selectedPost.caption}</Text>
                  {!!selectedPost.location && <Text style={styles.sectionSubtitle}>{selectedPost.location}</Text>}
                  {confirmDelete && (
                    <Text style={styles.deletePostText}>
                      Are you sure? This cannot be undone.
                    </Text>
                  )}

                  {!!deleteError && (
                    <Text style={styles.deletePostText}>
                      {deleteError}
                    </Text>
                  )}

                  <TouchableOpacity
                    style={styles.deletePostButton}
                    disabled={deletingPost}
                    onPress={() => {
                      if (confirmDelete) {
                        handleDeletePost();
                      } else {
                        setConfirmDelete(true);
                      }
                    }}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={20}
                      color="#C0392B"
                    />

                    <Text style={styles.deletePostText}>
                      {deletingPost
                        ? 'Deleting...'
                        : confirmDelete
                          ? 'Confirm Delete'
                          : 'Delete Post'}
                    </Text>
                  </TouchableOpacity>

                  {confirmDelete && !deletingPost && (
                    <TouchableOpacity
                      style={styles.cancelButton}
                      onPress={() => {
                        setConfirmDelete(false);
                        setDeleteError('');
                      }}
                    >
                      <Text style={styles.cancelText}>Cancel</Text>
                    </TouchableOpacity>
                  )}
                  {!confirmDelete && !deletingPost && (
                    <TouchableOpacity style={styles.postVisibilityOption} onPress={startEditPost}>
                      <Ionicons name="create-outline" size={20} color="#176B58" />
                      <Text style={styles.seeAll}>Edit Post</Text>
                    </TouchableOpacity>
                  )}
                    </>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* EXTRA SPACE FOR FLOATING TAB BAR */}
      <View style={styles.bottomSpace} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAF9',
  },

  scrollContent: {
    paddingBottom: 10,
  },

  // COVER PHOTO
  coverContainer: {
    width: '100%',
    height: 220,
    backgroundColor: '#DDE9E2',
    overflow: 'hidden',
  },

  coverPhoto: {
    width: '100%',
    height: '100%',
  },

  coverLabel: {
    position: 'absolute',
    bottom: 16,
    left: 20,
    backgroundColor: 'rgba(16, 42, 36, 0.78)',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
  },

  coverLabelText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },

  // PROFILE PICTURE
  profilePictureContainer: {
    marginTop: -65,
    marginLeft: 25,
    width: 130,
    height: 130,
  },

  profilePicture: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 5,
    borderColor: '#F8FAF9',
    backgroundColor: '#E4EBE7',
  },

  cameraButton: {
    position: 'absolute',
    right: -5,
    bottom: 0,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#176B58',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#F8FAF9',
  },

  cameraText: {
    fontSize: 25,
    color: 'white',
    lineHeight: 29,
  },

  // PROFILE INFORMATION
  profileInfo: {
    paddingHorizontal: 25,
    marginTop: 15,
  },

  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },

  userText: {
    flex: 1,
  },

  name: {
    fontSize: 27,
    fontWeight: 'bold',
    color: '#172B26',
  },

  username: {
    fontSize: 15,
    color: '#718079',
    marginTop: 4,
  },

  bio: {
    fontSize: 16,
    color: '#42534B',
    lineHeight: 24,
    marginTop: 15,
  },

  // EDIT PROFILE
  editButton: {
    borderWidth: 1,
    borderColor: '#C8D5CE',
    borderRadius: 20,
    paddingVertical: 9,
    paddingHorizontal: 13,
    marginLeft: 4,
  },

  editText: {
    fontSize: 13,
    color: '#176B58',
    fontWeight: '700',
  },

  editForm: {
    marginTop: 18,
    gap: 9,
  },

  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#344A40',
    marginTop: 5,
  },

  input: {
    borderWidth: 1,
    borderColor: '#D7E1DB',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 15,
    color: '#172B26',
    backgroundColor: 'white',
  },

  bioInput: {
    minHeight: 85,
    textAlignVertical: 'top',
  },

  cancelButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },

  cancelText: {
    fontSize: 14,
    color: '#718079',
    fontWeight: '600',
  },

  // PROFILE STATS
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 30,
    marginHorizontal: 25,
    paddingVertical: 20,
    backgroundColor: 'white',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8EEEA',
  },

  stat: {
    flex: 1,
    alignItems: 'center',
  },

  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#176B58',
  },

  statLabel: {
    fontSize: 14,
    color: '#718079',
    marginTop: 4,
  },

  divider: {
    width: 1,
    height: 42,
    backgroundColor: '#E0E7E2',
  },

  // MY TRIPS
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 25,
    marginTop: 35,
  },

  sectionTitle: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#172B26',
  },

  sectionSubtitle: {
    fontSize: 13,
    color: '#718079',
    marginTop: 5,
  },

  seeAll: {
    fontSize: 15,
    fontWeight: '700',
    color: '#176B58',
  },

  // NO TRIPS
  emptyTrips: {
    alignItems: 'center',
    marginTop: 20,
    marginHorizontal: 25,
    paddingVertical: 30,
    paddingHorizontal: 22,
    borderRadius: 20,
    backgroundColor: '#EEF3F0',
    borderWidth: 1,
    borderColor: '#E1EAE4',
  },

  travelIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#D9E9DF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },

  travelIcon: {
    fontSize: 28,
    color: '#176B58',
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#172B26',
  },

  emptyText: {
    marginTop: 9,
    fontSize: 14,
    color: '#617169',
    textAlign: 'center',
    lineHeight: 21,
  },

  createTripButton: {
    marginTop: 20,
    backgroundColor: '#176B58',
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: 24,
  },

  createTripText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 15,
  },

  postsLoading: { marginVertical: 25 },
  postGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginHorizontal: 25, marginTop: 18 },
  postTile: { width: '32%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: '#E4EBE7' },
  postImage: { width: '100%', height: '100%' },
  postPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 4 },
  postBadge: { position: 'absolute', right: 6, top: 6, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 12, padding: 5 },
  postPrivacy: { color: '#176B58', fontSize: 12, fontWeight: '600', marginTop: 8 },
  postModalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  postModalCard: { width: '100%', maxWidth: 560, maxHeight: '90%', backgroundColor: 'white', borderRadius: 18, padding: 16 },
  postClose: { alignSelf: 'flex-end', padding: 8 },
  postDetailImage: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#EEF3F0', borderRadius: 10 },
  postCaption: { color: '#172B26', fontSize: 16, lineHeight: 23, marginTop: 10 },

  // SPACE FOR FLOATING TAB BAR
  bottomSpace: {
    height: 120,
  },
  coverEditButton: {
    position: 'absolute',
    top: 16,
    right: 20,
    backgroundColor: 'rgba(83, 82, 82, 0.78)',
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 20,
  },

  coverEditText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '700',
  },
  postVisibilityOption: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: '#D7E1DB', borderRadius: 12,
    padding: 12, marginTop: 8,
  },
  postVisibilitySelected: { borderColor: '#176B58', backgroundColor: '#EEF5F1' },
  savePostButton: { backgroundColor: '#176B58', borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 10 },
  deletePostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#EAC5C1',
    backgroundColor: '#FFF2F2',
    borderRadius: 12,
  },
  deletePostText: {
    color: '#C0392B',
    fontSize: 14,
    fontWeight: '600',
  },
  tripList: {
    marginHorizontal: 25,
    marginTop: 20,
    gap: 12,
  },
  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1EAE4',
    padding: 16,
    gap: 14,
  },
  tripIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#D9E9DF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tripCardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#172B26',
  },
  tripCardSubtitle: {
    fontSize: 13,
    color: '#718079',
    marginTop: 5,
  },
  tripBudget: {
    fontSize: 14,
    fontWeight: '600',
    color: '#176B58',
    marginTop: 8,
  },
  tripPrivacy: {
    fontSize: 12,
    color: '#718079',
    marginTop: 5,
  },
});