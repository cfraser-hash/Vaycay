import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

import {
  publishPost,
  uploadPostImage,
  type PostVisibility,
} from "../services/api";

import { getAuthToken } from "../services/authStorage";

export default function CreatePostScreen() {
  const [selectedImage, setSelectedImage] =
    useState<ImagePicker.ImagePickerAsset | null>(null);

  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [message, setMessage] = useState("");
  const [visibility, setVisibility] =
  useState<PostVisibility>("private");
  const [isPublishing, setIsPublishing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [publishStatus, setPublishStatus] = useState("");
  const publishingRef = useRef(false);

  // Select a photo from the user's device
  async function pickImage() {
    try {
      setMessage("");
      setIsSuccess(false);

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
        });

      if (!result.canceled && result.assets.length > 0) {
        setSelectedImage(result.assets[0]);
      }
    } catch (error) {
      console.error("Image selection error:", error);
      setMessage("Unable to select a photo.");
    }
  }

  // Remove the selected photo
  function removeImage() {
    setSelectedImage(null);
    setMessage("");
  }


// UPLOAD IMAGE AND PUBLISH POST
async function handlePublishPost() {
  if (publishingRef.current) {
    return;
  }

  setMessage("");
  setIsSuccess(false);

  // Validate selected image
  if (!selectedImage) {
    setMessage("Please select a travel photo.");
    return;
  }

  // Validate caption
  if (!caption.trim()) {
    setMessage("Please write a caption.");
    return;
  }

  publishingRef.current = true;
  setIsPublishing(true);

  try {
    // Retrieve authentication token
    const token = await getAuthToken();

    if (!token) {
      throw new Error("Please log in to create a post.");
    }

    // Upload image to Cloudinary
    setPublishStatus("Uploading photo...");

    const imagePublicId = await uploadPostImage(
      token,
      selectedImage
    );

    // Save post to MongoDB
    setPublishStatus("Saving post...");

    await publishPost(token, {
      caption: caption.trim(),
      location: location.trim(),
      imagePublicId,
      visibility,
    });

    // Display success message
    setIsSuccess(true);
    setMessage("Post published successfully!");

    // Reset form
    setSelectedImage(null);
    setCaption("");
    setLocation("");
    setVisibility("private");

  } catch (error) {
    console.error("Publish post error:", error);

    setMessage(
      error instanceof Error
        ? error.message
        : "Unable to publish post. Please try again."
    );

  } finally {
    publishingRef.current = false;
    setIsPublishing(false);
    setPublishStatus("");
  }
}

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("./(tabs)/index")
              }
            }}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#176B58"
            />
          </TouchableOpacity>

          <Text style={styles.brand}>VAYCAY</Text>

          <Ionicons
            name="camera-outline"
            size={26}
            color="#176B58"
          />
        </View>

        {/* Introduction */}
        <View style={styles.intro}>
          <Text style={styles.eyebrow}>
            SHARE YOUR ADVENTURE
          </Text>

          <Text style={styles.heading}>
            Create a Post
          </Text>

          <Text style={styles.subtitle}>
            Inspire others with your travel experiences.
          </Text>
        </View>

        {/* Post creation form */}
        <View style={styles.formCard}>
          <Text style={styles.label}>
            Travel Photo *
          </Text>

          {/* Photo preview */}
          {selectedImage ? (
            <View style={styles.previewContainer}>
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.previewImage}
                resizeMode="cover"
              />

              <TouchableOpacity
                style={styles.removeImageButton}
                onPress={removeImage}
                disabled={isPublishing}
                accessibilityLabel="Remove photo"
              >
                <Ionicons
                  name="close"
                  size={22}
                  color="#FFFFFF"
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.changePhotoButton}
                onPress={pickImage}
                disabled={isPublishing}
              >
                <Ionicons
                  name="camera-outline"
                  size={18}
                  color="#FFFFFF"
                />

                <Text style={styles.changePhotoText}>
                  Change Photo
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.uploadBox}
              onPress={pickImage}
                disabled={isPublishing}
              activeOpacity={0.8}
            >
              <View style={styles.uploadIcon}>
                <Ionicons
                  name="image-outline"
                  size={32}
                  color="#176B58"
                />
              </View>

              <Text style={styles.uploadTitle}>
                Add a photo
              </Text>

              <Text style={styles.uploadSubtitle}>
                Choose from your photo library
              </Text>
            </TouchableOpacity>
          )}

          {/* Location */}
          <Text style={styles.label}>Location</Text>

          <View style={styles.locationInput}>
            <Ionicons
              name="location-outline"
              size={22}
              color="#176B58"
            />

            <TextInput
              style={styles.innerInput}
              placeholder="Add a destination (optional)"
              placeholderTextColor="#929C97"
              value={location}
              onChangeText={setLocation}
              editable={!isPublishing}
              maxLength={150}
            />
          </View>

          {/* Caption */}
          <Text style={styles.label}>Caption *</Text>

          <TextInput
            style={styles.captionInput}
            placeholder="Tell us about your travel experience..."
            placeholderTextColor="#929C97"
            value={caption}
            onChangeText={setCaption}
            editable={!isPublishing}
            multiline
            maxLength={500}
          />

          <Text style={styles.characterCount}>
            {caption.length}/500
          </Text>

          {/* Visibility */}
          <Text style={styles.label}>Post Visibility</Text>

          <View style={styles.visibilityOptions}>

            {/* Private option */}
            <TouchableOpacity
              disabled={isPublishing}
              onPress={() => setVisibility("private")}
              style={[
                styles.visibilityOption,
                visibility === "private" &&
                  styles.visibilityOptionSelected,
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={24}
                color="#176B58"
              />

              <View style={styles.visibilityText}>
                <Text style={styles.visibilityTitle}>
                  Private Post
                </Text>

                <Text style={styles.visibilitySubtitle}>
                  Only visible to you
                </Text>
              </View>

              <Ionicons
                name={
                  visibility === "private"
                    ? "radio-button-on"
                    : "radio-button-off"
                }
                size={22}
                color="#176B58"
              />
            </TouchableOpacity>

            {/* Public option */}
            <TouchableOpacity
              disabled={isPublishing}
              onPress={() => setVisibility("public")}
              style={[
                styles.visibilityOption,
                visibility === "public" &&
                  styles.visibilityOptionSelected,
              ]}
            >
              <Ionicons
                name="globe-outline"
                size={24}
                color="#176B58"
              />

              <View style={styles.visibilityText}>
                <Text style={styles.visibilityTitle}>
                  Public Post
                </Text>

                <Text style={styles.visibilitySubtitle}>
                  Visible to the VAYCAY community
                </Text>
              </View>

              <Ionicons
                name={
                  visibility === "public"
                    ? "radio-button-on"
                    : "radio-button-off"
                }
                size={22}
                color="#176B58"
              />
            </TouchableOpacity>

          </View>

          {/* Feedback */}
          {message !== "" && (
            <View
              style={[
                styles.feedbackCard,
                isSuccess
                  ? styles.successCard
                  : styles.errorCard,
              ]}
            >
              <Ionicons
                name={
                  isSuccess
                    ? "checkmark-circle"
                    : "alert-circle-outline"
                }
                size={22}
                color={isSuccess ? "#176B58" : "#B42318"}
              />

              <Text
                style={[
                  styles.feedbackText,
                  {
                    color: isSuccess
                      ? "#176B58"
                      : "#B42318",
                  },
                ]}
              >
                {message}
              </Text>
            </View>
          )}

          
          {/* Publish button */}
          <TouchableOpacity
            style={[
              styles.publishButton,
              isPublishing && styles.disabledButton,
            ]}
            onPress={handlePublishPost}
            disabled={isPublishing}
            activeOpacity={0.8}
          >
            {isPublishing ? (
              <ActivityIndicator
                size="small"
                color="#FFFFFF"
              />
            ) : (
              <Ionicons
                name="send-outline"
                size={21}
                color="#FFFFFF"
              />
            )}

            <Text style={styles.publishButtonText}>
              {isPublishing
                ? publishStatus || "Publishing..."
                : "Publish Post"}
            </Text>
          </TouchableOpacity>


          <Text style={styles.requiredText}>
            * Required fields
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAF9",
  },

  container: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 50,
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },

  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EAF2EE",
    justifyContent: "center",
    alignItems: "center",
  },

  brand: {
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 2,
    color: "#176B58",
  },

  intro: {
    marginBottom: 24,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: "#176B58",
    marginBottom: 8,
  },

  heading: {
    fontSize: 34,
    fontWeight: "800",
    color: "#172B26",
  },

  subtitle: {
    fontSize: 15,
    color: "#68736F",
    marginTop: 7,
    lineHeight: 21,
  },

  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E4EAE6",
    padding: 20,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#172B26",
    marginBottom: 10,
  },

  uploadBox: {
    height: 200,
    backgroundColor: "#EDF4F0",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#B5CEC0",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },

  uploadIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#DCEBE3",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  uploadTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#176B58",
  },

  uploadSubtitle: {
    fontSize: 13,
    color: "#68736F",
    marginTop: 5,
  },

  previewContainer: {
    position: "relative",
    marginBottom: 24,
    borderRadius: 16,
    overflow: "hidden",
  },

  previewImage: {
    width: "100%",
    aspectRatio: 4 / 3,
    backgroundColor: "#EDF4F0",
  },

  removeImageButton: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },

  changePhotoButton: {
    position: "absolute",
    bottom: 12,
    right: 12,
    backgroundColor: "rgba(0,0,0,0.65)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  changePhotoText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },

  locationInput: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAF9",
    borderWidth: 1,
    borderColor: "#E4EAE6",
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 24,
    gap: 10,
  },

  innerInput: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 15,
    color: "#172B26",
  },

  captionInput: {
    backgroundColor: "#F8FAF9",
    borderWidth: 1,
    borderColor: "#E4EAE6",
    borderRadius: 12,
    minHeight: 130,
    padding: 14,
    fontSize: 15,
    color: "#172B26",
    textAlignVertical: "top",
  },

  characterCount: {
    fontSize: 12,
    color: "#929C97",
    textAlign: "right",
    marginTop: 7,
    marginBottom: 22,
  },

  visibilityOptions: {
  gap: 10,
  marginBottom: 24,
  },

  visibilityOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAF9",
    borderWidth: 1,
    borderColor: "#E4EAE6",
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },

  visibilityOptionSelected: {
    backgroundColor: "#EDF4F0",
    borderColor: "#176B58",
  },


  visibilityText: {
    flex: 1,
  },

  visibilityTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#172B26",
  },

  visibilitySubtitle: {
    fontSize: 12,
    color: "#68736F",
    marginTop: 4,
  },

  message: {
    fontSize: 14,
    color: "#68736F",
    marginBottom: 16,
    lineHeight: 20,
  },

  publishButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#176B58",
    borderRadius: 14,
    paddingVertical: 16,
    gap: 9,
  },

  publishButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  requiredText: {
    fontSize: 12,
    color: "#929C97",
    textAlign: "center",
    marginTop: 14,
  },
  disabledButton: { opacity: 0.65 },
  feedbackCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
    gap: 10,
  },
  successCard: { backgroundColor: "#EDF4F0", borderColor: "#B5CEC0" },
  errorCard: { backgroundColor: "#FEF3F2", borderColor: "#FECDCA" },
  feedbackText: { flex: 1, fontSize: 14, fontWeight: "500", lineHeight: 20 },
});
