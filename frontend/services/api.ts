// VAYCAY API Service

import type { ImagePickerAsset } from "expo-image-picker";
import { Platform } from "react-native";

const API_URL = 
  process.env.EXPO_PUBLIC_API_URL || 
  "https://vaycay-9woq.onrender.com/api";
console.log("VAYCAY API URL", API_URL)

// SIGNUP REQUEST
export async function signupUser(userData: {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
}) {
  const response = await fetch(`${API_URL}/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(userData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Signup failed.");
  }

  return data;
}

// LOGIN REQUEST
export async function loginUser(userData: {
  email: string;
  password: string;
}) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(userData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Login failed.");
  }

  return data;
}

// GET USER PROFILE
export async function getProfile(token: string) {
  const response = await fetch(`${API_URL}/users/profile`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to retrieve profile.");
  }

  return data;
}

// UPDATE USER PROFILE
export async function updateProfile(
  token: string,
  profileData: {
    firstName?: string;
    lastName?: string;
    username?: string;
    bio?: string;
    profilePicture?: string;
    coverPhoto?: string;
  }
) {
  const response = await fetch(`${API_URL}/users/profile`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(profileData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to update profile.");
  }

  return data;
}

// REQUEST SECURE CLOUDINARY UPLOAD SIGNATURE
async function getProfilePhotoSignature(
  token: string,
  photoType: "profile" | "cover"
) {
  const response = await fetch(
    `${API_URL}/users/profile-photo/sign`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ photoType }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to prepare photo upload."
    );
  }

  return data;
}

// UPLOAD PROFILE OR COVER IMAGE TO CLOUDINARY
export async function uploadProfileImage(
  token: string,
  asset: ImagePickerAsset,
  photoType: "profile" | "cover"
) {
  // Request secure upload signature from backend
  const signatureData = await getProfilePhotoSignature(
    token,
    photoType
  );

  const {
    cloudName,
    apiKey,
    timestamp,
    folder,
    publicId,
    signature,
  } = signatureData;

  // Prepare image upload
  const formData = new FormData();

  if (Platform.OS === "web") {
    const imageResponse = await fetch(asset.uri);
    const imageBlob = await imageResponse.blob();

    formData.append(
      "file",
      imageBlob,
      asset.fileName || "vaycay-photo.jpg"
    );
  } else {
    formData.append(
      "file",
      {
        uri: asset.uri,
        name: asset.fileName || "vaycay-photo.jpg",
        type: asset.mimeType || "image/jpeg",
      } as any
    );
  }

  // Add signed Cloudinary parameters
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", folder);
  formData.append("public_id", publicId);
  formData.append("signature", signature);

  // Upload image directly to Cloudinary
  const cloudinaryResponse = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const cloudinaryData = await cloudinaryResponse.json();

  if (!cloudinaryResponse.ok) {
    throw new Error(
      cloudinaryData.error?.message ||
      "Unable to upload photo."
    );
  }

  if (!cloudinaryData.secure_url) {
    throw new Error("Cloudinary did not return an image URL.");
  }

  const imageURL = cloudinaryData.secure_url;

  // Save image URL in MongoDB
  if (photoType === "profile") {
    await updateProfile(token, {
      profilePicture: imageURL,
    });
  } else {
    await updateProfile(token, {
      coverPhoto: imageURL,
    });
  }

  return imageURL as string;
}

// DESTINATION SEARCH RESULT TYPE
export type DestinationSuggestion = {
  id: string;
  name: string;
  country: string;
  city: string;
  state: string;
  formatted: string;
  latitude: number;
  longitude: number;
  type: string;
};

// ATTRACTION RESULT TYPE
export type NearbyPlace = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  categories: string[];
  distance: number | null;
  image?: string | null;
  imageAttribution?: string | null;
};

// SEARCH CITIES, COUNTRIES, AND PLACES
export async function searchDestinationSuggestions(
  query: string
): Promise<DestinationSuggestion[]> {
  const response = await fetch(
    `${API_URL}/places/autocomplete?text=${encodeURIComponent(query)}`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to search destinations."
    );
  }

  return data.results || [];
}

// FIND ATTRACTIONS NEAR A SELECTED DESTINATION
export async function getNearbyAttractions(
  latitude: number,
  longitude: number,
  category: "attractions" | "museums" | "beaches" | "parks" | "culture" = "attractions"
): Promise<NearbyPlace[]> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    category,
  });

  const response = await fetch(
    `${API_URL}/places/nearby?${params.toString()}`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to find nearby attractions."
    );
  }

  return data.results || [];
}
// GET SAVED FAVORITES
export async function getFavorites(token: string) {
  const response = await fetch(`${API_URL}/users/favorites`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to retrieve favorites.");
  }

  return data.favorites || [];
}

// SAVE AN ATTRACTION TO FAVORITES
export async function saveFavorite(
  token: string,
  attraction: {
    id: string;
    name: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    category: string;
    distance: number | null;
  }
) {
  const response = await fetch(`${API_URL}/users/favorites`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(attraction),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to save favorite.");
  }

  return data;
}

// REMOVE AN ATTRACTION FROM FAVORITES
export async function removeFavorite(
  token: string,
  favoriteId: string
) {
  const response = await fetch(
    `${API_URL}/users/favorites/${encodeURIComponent(favoriteId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to remove favorite.");
  }

  return data;
}
  // ========================================
  // VAYCAY POSTS
  // ========================================

  // POST VISIBILITY
  export type PostVisibility = "public" | "private";

  // POST RESULT TYPE
  export type Post = {
    id: string;
    userId: string;
    caption: string;
    location: string;
    mediaUrls: string[];
    visibility: PostVisibility;
    likesCount: number;
    createdAt: string;
    updatedAt?: string;
  };

  // CREATE POST DATA
  export type CreatePostData = {
    caption: string;
    location?: string;
    imagePublicId: string;
    visibility?: PostVisibility;
  };

  // UPDATE POST DATA
  export type UpdatePostData = {
    caption?: string;
    location?: string;
    visibility?: PostVisibility;
  };

// REQUEST POST IMAGE UPLOAD SIGNATURE
async function getPostPhotoSignature(token: string) {
  const response = await fetch(
    `${API_URL}/posts/upload/sign`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to prepare post image upload."
    );
  }

  return data;
}

// UPLOAD POST IMAGE TO CLOUDINARY
export async function uploadPostImage(
  token: string,
  asset: ImagePickerAsset
): Promise<string> {
  // Request secure upload signature
  const signatureData = await getPostPhotoSignature(token);

  const {
    cloudName,
    apiKey,
    timestamp,
    folder,
    publicId,
    signature,
    type,
  } = signatureData;

  if (type !== "authenticated") {
    throw new Error(
      "Protected image upload is not configured."
    );
  }

  // Prepare image upload
  const formData = new FormData();

  if (Platform.OS === "web") {
    const imageResponse = await fetch(asset.uri);

    if (!imageResponse.ok) {
      throw new Error("Unable to read selected image.");
    }

    const imageBlob = await imageResponse.blob();

    formData.append(
      "file",
      imageBlob,
      asset.fileName || "vaycay-post.jpg"
    );
  } else {
    formData.append(
      "file",
      {
        uri: asset.uri,
        name: asset.fileName || "vaycay-post.jpg",
        type: asset.mimeType || "image/jpeg",
      } as any
    );
  }

  // Add signed Cloudinary parameters
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", folder);
  formData.append("public_id", publicId);
  formData.append("signature", signature);
  formData.append("type", type);

  // Upload image directly to Cloudinary
  const cloudinaryResponse = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const cloudinaryData = await cloudinaryResponse.json();

  if (!cloudinaryResponse.ok) {
    throw new Error(
      cloudinaryData.error?.message ||
      "Unable to upload post image."
    );
  }

  if (
    !cloudinaryData.public_id ||
    cloudinaryData.type !== "authenticated"
  ) {
    throw new Error(
      "Cloudinary did not return a protected image."
    );
  }

  return cloudinaryData.public_id as string;
}

// PUBLISH A NEW POST
export async function publishPost(
  token: string,
  postData: CreatePostData
): Promise<Post> {
  const response = await fetch(`${API_URL}/posts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...postData,
      visibility: postData.visibility || "private",
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to publish post."
    );
  }

  return data.post;
}

// GET COMMUNITY POSTS
export async function getCommunityPosts(
  token: string
): Promise<Post[]> {
  const response = await fetch(`${API_URL}/posts`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to retrieve community posts."
    );
  }

  return data.posts || [];
}

// GET AUTHENTICATED USER'S POSTS
export async function getMyPosts(
  token: string
): Promise<Post[]> {
  const response = await fetch(`${API_URL}/posts/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to retrieve your posts."
    );
  }

  return data.posts || [];
}

// GET INDIVIDUAL POST
export async function getPostById(
  token: string,
  postId: string
): Promise<Post> {
  const response = await fetch(
    `${API_URL}/posts/${encodeURIComponent(postId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to retrieve post."
    );
  }

  return data.post;
}

// UPDATE AN EXISTING POST
export async function updatePost(
  token: string,
  postId: string,
  postData: UpdatePostData
): Promise<Post> {
  const response = await fetch(
    `${API_URL}/posts/${encodeURIComponent(postId)}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(postData),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to update post."
    );
  }

  return data.post;
}

// DELETE AN EXISTING POST
export async function deletePost(
  token: string,
  postId: string
) {
  const response = await fetch(
    `${API_URL}/posts/${encodeURIComponent(postId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to delete post."
    );
  }

  return data;
}

// GENERATE AI TRIP
export async function generateAiTrip(tripData: any) {
  const response = await fetch(`${API_URL}/trips/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(tripData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Unable to generate trip.");
  }

  return data.trip;
}

// HELP ME DECIDE
export async function suggestTripDestinations(preferences: any) {
  const response = await fetch(`${API_URL}/trips/suggest`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(preferences),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Unable to suggest destinations.");
  }

  return data.destinations;
}

// EDIT AI TRIP
export async function editAiTrip(editData: any) {
  const response = await fetch(`${API_URL}/trips/edit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(editData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Unable to update trip.");
  }

  return data.trip;
}