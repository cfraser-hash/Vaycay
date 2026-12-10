import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';

const ACTIVE_COLOR = '#FFFFFF';
const INACTIVE_COLOR = '#B9D5CC';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: ACTIVE_COLOR,
        tabBarInactiveTintColor: INACTIVE_COLOR,

        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          marginBottom: 5,
        },

        tabBarStyle: {
          position: 'absolute',
          bottom: 20,
          left: 20,
          right: 20,
          height: 70,
          borderRadius: 35,
          backgroundColor: '#176B58',
          borderTopWidth: 0,
          paddingTop: 8,
          paddingBottom: 8,

          shadowColor: '#000',
          shadowOffset: {
            width: 0,
            height: 4,
          },
          shadowOpacity: 0.15,
          shadowRadius: 10,
          elevation: 8,
        },
      }}
    >
      {/* DISCOVER */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Discover',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'compass' : 'compass-outline'}
              color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
              size={25}
            />
          ),
        }}
      />

      {/* COMMUNITY */}
      <Tabs.Screen
        name="community"
        options={{
          title: 'Community',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'people' : 'people-outline'}
              color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
              size={25}
            />
          ),
        }}
      />

      {/* PLAN */}
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name="add-circle"
              color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
              size={32}
            />
          ),
        }}
      />

      {/* SAVED */}
      <Tabs.Screen
        name="saved"
        options={{
          title: 'Saved',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'bookmark' : 'bookmark-outline'}
              color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
              size={25}
            />
          ),
        }}
      />

      {/* PROFILE */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
              size={25}
            />
          ),
        }}
      />
    </Tabs>
  );
}