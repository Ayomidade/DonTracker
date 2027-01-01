import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import {
  Camera,
  Map,
  Marker,
  type CameraRef,
} from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import NetInfo from "@react-native-community/netinfo";
import { useFocusEffect, useRouter } from "expo-router";
import { io, type Socket } from "socket.io-client";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AppText, Button, Card, Screen } from "../../src/components";
import {
  listCircles,
  type Circle,
  type CircleMember,
} from "../../src/services/circlesApi";
import {
  getCircleLocations,
  postLocation,
  updateSharing,
  type LiveLocation,
} from "../../src/services/liveApi";
import { useAuth } from "../../src/store/AuthContext";
import {
  setLocationTrackingPolicy,
  startBackgroundLocation,
  stopBackgroundLocation,
} from "../../src/services/backgroundLocation";
import { activeSos, resolveSos, sendSos } from "../../src/services/sosApi";
import { colors } from "../../src/theme";
import { toLngLat } from "../../src/utils/mapCoordinates";

const defaultRegion = {
  latitude: 6.5244,
  longitude: 3.3792,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};
const mapStyle = "https://tiles.openfreemap.org/styles/liberty";

function memberId(member: CircleMember) {
  return typeof member.user === "string" ? member.user : member.user._id;
}

export default function MapScreen() {
  const { token } = useAuth();
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarHeight = 0; // screen already ends above the tab bar
  const cameraRef = useRef<CameraRef>(null);
  const socketRef = useRef<Socket | null>(null);
  const [permission, setPermission] =
    useState<Location.PermissionStatus | null>(null);
  const [circles, setCircles] = useState<Circle[]>([]);
  const [circleId, setCircleId] = useState("");
  const [locations, setLocations] = useState<LiveLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<LiveLocation | null>(null);
  const [selectedMember, setSelectedMember] = useState<CircleMember | null>(
    null,
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sharingLoading, setSharingLoading] = useState(false);
  const [sharingOpen, setSharingOpen] = useState(false);
  const [locationAudience, setLocationAudience] = useState(false);
  const [backgroundPermission, setBackgroundPermission] =
    useState<Location.PermissionStatus | null>(null);
  const [backgroundTrackingActive, setBackgroundTrackingActive] =
    useState(false);
  const [backgroundCanAskAgain, setBackgroundCanAskAgain] = useState(true);
  const [backgroundError, setBackgroundError] = useState("");
  const [sosCountdown, setSosCountdown] = useState<number | null>(null);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosError, setSosError] = useState("");
  const [activeSosId, setActiveSosId] = useState<string | null>(null);
  const [incomingSos, setIncomingSos] = useState<{
    alertId: string;
    userName: string;
    latitude: number;
    longitude: number;
  } | null>(null);
  const sosHoldTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [explainerSeen, setExplainerSeen] = useState(false);
  const locationSubscription = useRef<Location.LocationSubscription | null>(
    null,
  );
  const [sosHolding, setSosHolding] = useState(false);

  async function loadPermission() {
    const result = await Location.requestForegroundPermissionsAsync();
    setPermission(result.status);
  }

  async function loadCircles() {
    if (!token) return;
    const network = await NetInfo.fetch();
    if (!network.isConnected) {
      setError("You are offline. Check your connection and try again.");
      setLoading(false);
      return;
    }
    try {
      const response = await listCircles(token);
      const nextCircles = response.data?.circles || [];
      setCircles(nextCircles);
      if (!circleId && nextCircles[0]) setCircleId(nextCircles[0]._id);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load circles",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void SecureStore.getItemAsync("donreach_location_explainer_seen").then(
      (seen) => {
        if (seen !== "seen") {
          router.replace("/location-explainer");
        } else {
          setExplainerSeen(true);
        }
      },
    );
  }, [token]);

  useEffect(() => {
    if (!explainerSeen) return;
    void Location.getForegroundPermissionsAsync().then((result) =>
      setPermission(result.status),
    );
  }, [explainerSeen]);

  useFocusEffect(
    useCallback(() => {
      if (explainerSeen) {
        void loadCircles();
        void syncBackgroundTracking();
      }
    }, [explainerSeen, token]),
  );

  async function syncBackgroundTracking() {
    if (!token) return false;
    try {
      const [circlesResponse, sosResponse] = await Promise.all([
        listCircles(token),
        activeSos(token),
      ]);
      const nextCircles = circlesResponse.data?.circles || [];
      const activeSharingDeadlines: number[] = [];
      let hasPermanentSharing = false;
      for (const circle of nextCircles) {
        const member = circle.members.find((item) => {
          const id = typeof item.user === "string" ? item.user : item.user._id;
          return id === user?.id;
        });
        if (!member?.sharingEnabled) continue;
        const expiry = member.sharingUntil
          ? new Date(member.sharingUntil).getTime()
          : null;
        if (expiry != null && expiry <= Date.now()) continue;
        if (expiry == null) hasPermanentSharing = true;
        else activeSharingDeadlines.push(expiry);
      }
      const sosAlerts =
        sosResponse.data?.alerts ||
        (sosResponse.data?.alert ? [sosResponse.data.alert] : []);
      for (const alert of sosAlerts) {
        const expiry = new Date(alert.expiresAt).getTime();
        if (expiry > Date.now()) activeSharingDeadlines.push(expiry);
      }
      const hasAudience =
        hasPermanentSharing || activeSharingDeadlines.length > 0;
      const trackingExpiry =
        hasPermanentSharing || activeSharingDeadlines.length === 0
          ? null
          : Math.max(...activeSharingDeadlines);
      setCircles(nextCircles);
      setLocationAudience(hasAudience);
      if (hasAudience) await setLocationTrackingPolicy(true, trackingExpiry);
      else await setLocationTrackingPolicy(false);
      const permissionResult = await Location.getBackgroundPermissionsAsync();
      setBackgroundPermission(permissionResult.status);
      setBackgroundCanAskAgain(permissionResult.canAskAgain);
      if (
        hasAudience &&
        permissionResult.status === Location.PermissionStatus.GRANTED
      ) {
        const started = await startBackgroundLocation();
        setBackgroundTrackingActive(started);
        setBackgroundError(
          started
            ? ""
            : "Background updates could not start. Sharing continues while DonReach is open.",
        );
        return started;
      }
      await stopBackgroundLocation();
      setBackgroundTrackingActive(false);
      return false;
    } catch {
      // Keep the current tracking state when the network fails
      return false;
    }
  }

  async function enableBackgroundUpdates() {
    setBackgroundError("");
    try {
      const result = await Location.requestBackgroundPermissionsAsync();
      setBackgroundPermission(result.status);
      setBackgroundCanAskAgain(result.canAskAgain);
      if (result.status !== Location.PermissionStatus.GRANTED) {
        setBackgroundError(
          result.canAskAgain
            ? "Background access was not granted. Sharing will continue while DonReach is open."
            : "Enable background location in system settings. Sharing will continue while DonReach is open.",
        );
        return;
      }
      await syncBackgroundTracking();
    } catch {
      setBackgroundError(
        "Could not enable background updates. Sharing will continue while DonReach is open.",
      );
    }
  }

  useEffect(() => {
    if (
      permission !== Location.PermissionStatus.GRANTED ||
      !token ||
      !locationAudience
    )
      return;
    let stopped = false;
    let resolvedSubscription: Location.LocationSubscription | null = null;
    void Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, distanceInterval: 50 },
      (location) => {
        if (!stopped)
          void postLocation(
            token,
            location.coords.latitude,
            location.coords.longitude,
            location.coords.accuracy,
            undefined,
          );
      },
    )
      .then((subscription) => {
        if (stopped) {
          subscription.remove();
        } else {
          resolvedSubscription = subscription;
          locationSubscription.current = subscription;
        }
      })
      .catch(() => {
        if (!stopped)
          setError(
            "Location updates are unavailable. Check that location services are enabled.",
          );
      });
    return () => {
      stopped = true;
      resolvedSubscription?.remove();
      locationSubscription.current?.remove();
      locationSubscription.current = null;
    };
  }, [permission, token, locationAudience]);

  useEffect(() => {
    if (!circleId) return;
    if (!token) return;
    void getCircleLocations(token, circleId)
      .then((response) => {
        setLocations(response.data?.locations || []);
      })
      .catch((requestError) => {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Could not load locations",
        );
      });
  }, [circleId, token]);

  useEffect(() => {
    if (!token) return;
    void activeSos(token)
      .then((response) => {
        setActiveSosId(response.data?.alert?._id || null);
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!token || !circleId) return;
    const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!apiUrl) return;
    const socket = io(apiUrl.replace(/\/api\/v1$/, ""), { auth: { token } });
    socketRef.current = socket;
    socket.on("connect", () => socket.emit("join-circle", { circleId }));
    socket.on(
      "circle:location",
      (payload: {
        circleId: string;
        userId: string;
        userName?: string;
        location: {
          latitude: number;
          longitude: number;
          accuracy?: number | null;
          battery?: number | null;
          recordedAt: string;
        };
      }) => {
        if (payload.circleId !== circleId) return;
        setLocations((current) => [
          ...current.filter((item) => item.user.id !== payload.userId),
          {
            user: { id: payload.userId, name: payload.userName || "Member" },
            latitude: payload.location.latitude,
            longitude: payload.location.longitude,
            accuracy: payload.location.accuracy,
            battery: payload.location.battery,
            recordedAt: payload.location.recordedAt,
          },
        ]);
      },
    );
    socket.on(
      "circle:location-removed",
      (payload: { circleId: string; userId: string }) => {
        if (payload.circleId !== circleId) return;
        setLocations((current) =>
          current.filter((item) => item.user.id !== payload.userId),
        );
        setSelected((current) =>
          current?.user.id === payload.userId ? null : current,
        );
      },
    );
    socket.on("circle:removed", (payload: { circleId: string }) => {
      if (payload.circleId === circleId) {
        setLocations([]);
        setSelected(null);
        setSelectedMember(null);
        void loadCircles();
        void syncBackgroundTracking();
      }
    });
    socket.on(
      "circle:sos",
      (payload: {
        alertId: string;
        circleId: string;
        userId: string;
        userName: string;
        latitude: number;
        longitude: number;
      }) => {
        if (payload.circleId === circleId && payload.userId !== user?.id) {
          setIncomingSos({
            alertId: payload.alertId,
            userName: payload.userName,
            latitude: payload.latitude,
            longitude: payload.longitude,
          });
        }
      },
    );
    socket.on("circle:sos-resolved", (payload: { alertId: string }) => {
      setIncomingSos((current) =>
        current?.alertId === payload.alertId ? null : current,
      );
    });
    return () => {
      socket.emit("leave-circle", { circleId });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [circleId, token]);

  async function sendCurrentLocation() {
    if (!token || permission !== Location.PermissionStatus.GRANTED) return;
    const current = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    await postLocation(
      token,
      current.coords.latitude,
      current.coords.longitude,
      current.coords.accuracy,
      undefined,
    );
  }

  function recenter() {
    const mine =
      locations.find((item) => item.user.id === user?.id) || locations[0];
    if (!mine) return;
    cameraRef.current?.easeTo({
      center: toLngLat(mine),
      zoom: 14,
      duration: 400,
    });
  }

  const currentCircle = circles.find((circle) => circle._id === circleId);
  const currentMember = currentCircle?.members.find((member) => {
    const id = typeof member.user === "string" ? member.user : member.user._id;
    return id === user?.id;
  });
  const selectedMemberUser =
    selectedMember && typeof selectedMember.user !== "string"
      ? selectedMember.user
      : null;

  function memberState(member: CircleMember, location?: LiveLocation) {
    const sharingActive =
      member.sharingEnabled &&
      (!member.sharingUntil ||
        new Date(member.sharingUntil).getTime() > Date.now());
    if (!sharingActive) return "Sharing paused";
    if (!location) return "Waiting for location";
    return Date.now() - new Date(location.recordedAt).getTime() > 15 * 60 * 1000
      ? "Location is out of date"
      : "Sharing live";
  }

  async function setSharing(
    enabled: boolean,
    duration: "off" | "15m" | "1h" | "8h" | "until-off",
  ) {
    if (!token || !circleId) return;
    setSharingLoading(true);
    try {
      const response = await updateSharing(token, circleId, enabled, duration);
      const sharing = response.data?.sharing;
      setCircles((current) =>
        current.map((circle) => {
          if (circle._id !== circleId) return circle;
          return {
            ...circle,
            members: circle.members.map((member) => {
              const id =
                typeof member.user === "string" ? member.user : member.user._id;
              return id === user?.id
                ? {
                    ...member,
                    sharingEnabled: sharing?.enabled ?? enabled,
                    sharingUntil:
                      sharing?.sharingUntil ??
                      (duration === "until-off" ? null : undefined),
                  }
                : member;
            }),
          };
        }),
      );
      if (enabled) {
        setLocationAudience(true);
        await sendCurrentLocation();
      }
      await syncBackgroundTracking();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not update sharing",
      );
    } finally {
      setSharingLoading(false);
    }
  }

  function beginSosHold() {
    setSosError("");
    setSosHolding(true);
    sosHoldTimer.current = setTimeout(() => {
      setSosHolding(false);
      setSosCountdown(5);
    }, 3000);
  }

  function cancelSosHold() {
    setSosHolding(false);
    if (sosHoldTimer.current) clearTimeout(sosHoldTimer.current);
    sosHoldTimer.current = null;
  }

  useEffect(() => {
    if (sosCountdown === null) return;
    const timer = setTimeout(() => {
      if (sosCountdown <= 1) {
        setSosCountdown(null);
        void sendSosNow();
      } else {
        setSosCountdown((count) => (count == null ? null : count - 1));
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [sosCountdown]);

  async function sendSosNow() {
    if (!token || !circleId) return;
    setSosLoading(true);
    setSosError("");
    try {
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const response = await sendSos(
        token,
        circleId,
        current.coords.latitude,
        current.coords.longitude,
      );
      setActiveSosId(response.data?.alert?._id || null);
      setLocationAudience(true);
      const trackingStarted = await syncBackgroundTracking();
      if (!trackingStarted)
        setSosError(
          "SOS sent. Keep DonReach open so your location keeps updating.",
        );
    } catch (requestError) {
      setSosError(
        requestError instanceof Error
          ? requestError.message
          : "Could not send SOS",
      );
    } finally {
      setSosLoading(false);
    }
  }

  useEffect(() => {
    if (!currentMember?.sharingEnabled || !currentMember.sharingUntil) return;
    const timeout = new Date(currentMember.sharingUntil).getTime() - Date.now();
    if (timeout <= 0) {
      return;
    }
    const timer = setTimeout(() => {
      if (!activeSosId)
        setLocations((current) =>
          current.filter((item) => item.user.id !== user?.id),
        );
      setCircles((current) =>
        current.map((circle) =>
          circle._id === circleId
            ? {
                ...circle,
                members: circle.members.map((member) => {
                  const id =
                    typeof member.user === "string"
                      ? member.user
                      : member.user._id;
                  return id === user?.id
                    ? { ...member, sharingEnabled: false, sharingUntil: null }
                    : member;
                }),
              }
            : circle,
        ),
      );
      void syncBackgroundTracking();
    }, timeout);
    return () => clearTimeout(timer);
  }, [
    currentMember?.sharingEnabled,
    currentMember?.sharingUntil,
    circleId,
    user?.id,
    activeSosId,
  ]);

  if (permission !== Location.PermissionStatus.GRANTED) {
    return (
      <Screen edges={["top"]}>
        <Card>
          <AppText variant="title">Location permission</AppText>
          <AppText tone="muted" className="mt-3">
            {permission === Location.PermissionStatus.DENIED
              ? "Location permission is denied. Enable it in system settings to use the live map."
              : "DonReach needs while-in-use location permission to show your location."}
          </AppText>
          {permission !== Location.PermissionStatus.DENIED ? (
            <View className="mt-5">
              <Button title="Allow location" onPress={loadPermission} />
            </View>
          ) : null}
        </Card>
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen edges={["top"]}>
        <View className="items-center py-10">
          <ActivityIndicator color={colors.primary} />
          <AppText tone="muted" className="mt-3">
            Loading map...
          </AppText>
        </View>
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen edges={["top"]}>
        <Card>
          <AppText variant="title">Map unavailable</AppText>
          <AppText tone="danger" className="mt-3">
            {error}
          </AppText>
          <View className="mt-5">
            <Button
              title="Try again"
              onPress={() => {
                setError("");
                setLoading(true);
                void loadCircles();
              }}
            />
          </View>
        </Card>
      </Screen>
    );
  }

  return (
    <View className="flex-1 bg-cream">
      <Map
        style={{ flex: 1 }}
        mapStyle={mapStyle}
        attribution
        attributionPosition={{ bottom: 96, right: 8 }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: toLngLat(defaultRegion), zoom: 11 }}
        />
        {locations.map((location) => (
          <Marker
            key={location.user.id}
            id={`member-${location.user.id}`}
            lngLat={toLngLat(location)}
            onPress={() => {
              setSelected(location);
              setSelectedMember(
                currentCircle?.members.find(
                  (member) => memberId(member) === location.user.id,
                ) || null,
              );
              setSheetOpen(true);
            }}
          >
            <View
              className={`h-11 min-w-11 items-center justify-center rounded-full border-2 border-white px-2 shadow ${location.user.id === user?.id ? "bg-reach-green" : "bg-arrival-amber"}`}
            >
              <Ionicons
                name={location.user.id === user?.id ? "navigate" : "person"}
                size={20}
                color={location.user.id === user?.id ? "#FFFFFF" : colors.text}
              />
            </View>
          </Marker>
        ))}
        {incomingSos ? (
          <Marker
            id={`sos-${incomingSos.alertId}`}
            lngLat={toLngLat(incomingSos)}
            anchor="bottom"
          >
            <View className="h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-sos-red shadow">
              <Ionicons name="alert" size={24} color="#FFFFFF" />
            </View>
          </Marker>
        ) : null}
      </Map>

      <View
        className="absolute left-5 right-5 flex-row items-center justify-between"
        style={{ top: insets.top + 12 }}
      >
        {circles.length > 1 ? (
          <ScrollView
            horizontal
            className="rounded-[14px] bg-white max-w-[70%]"
            contentContainerClassName="gap-2 p-2"
          >
            {circles.map((circle) => (
              <Pressable
                key={circle._id}
                onPress={() => setCircleId(circle._id)}
                className={`rounded-[14px] px-3 py-2 ${circleId === circle._id ? "bg-reach-green" : "bg-white"}`}
              >
                <AppText
                  variant="caption"
                  tone={circleId === circle._id ? "inverse" : "text"}
                >
                  {circle.name}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        <View className="flex-row gap-2">
          <Pressable
            accessibilityRole="button"
            onPress={() => setSharingOpen((open) => !open)}
            className="min-h-12 rounded-[14px] bg-white px-4 items-center justify-center"
          >
            <AppText variant="caption" tone="primary">
              Sharing
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={recenter}
            className="min-h-12 min-w-12 items-center justify-center rounded-[14px] bg-white"
          >
            <Ionicons name="locate-outline" size={24} color={colors.primary} />
          </Pressable>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        onPressIn={beginSosHold}
        onPressOut={cancelSosHold}
        disabled={sosLoading}
        className="absolute right-5 min-h-12 rounded-[14px] bg-sos-red px-4 items-center justify-center"
        style={{ top: insets.top + 72 }}
      >
        <AppText variant="button" tone="inverse">
          {sosCountdown != null
            ? `Sending in ${sosCountdown}`
            : sosHolding
              ? "Keep holding…"
              : "Hold for SOS"}
        </AppText>
      </Pressable>
      {sosCountdown != null ? (
        <View
          className="absolute left-5 right-24 rounded-[14px] bg-white p-3"
          style={{ top: insets.top + 72 }}
        >
          <AppText tone="danger">SOS countdown</AppText>
          <Button
            title="Cancel"
            variant="secondary"
            onPress={() => setSosCountdown(null)}
          />
        </View>
      ) : null}
      {sosError ? (
        <AppText
          tone="danger"
          className="absolute left-5 right-5"
          style={{ top: insets.top + 132 }}
        >
          {sosError}
        </AppText>
      ) : null}
      {activeSosId ? (
        <View
          className="absolute left-5 right-5 rounded-[14px] bg-white p-3"
          style={{ top: insets.top + 132 }}
        >
          <AppText tone="danger">
            SOS sent. This does not contact police or emergency services.
          </AppText>
          <View className="mt-2">
            <Button
              title="I'm safe"
              onPress={async () => {
                if (token) await resolveSos(token, activeSosId);
                const remaining = token ? await activeSos(token) : null;
                setActiveSosId(remaining?.data?.alert?._id || null);
                await syncBackgroundTracking();
              }}
            />
          </View>
        </View>
      ) : null}

      {incomingSos ? (
        <View
          className="absolute left-5 right-5 rounded-[14px] bg-white p-3"
          style={{ top: insets.top + 132 }}
        >
          <AppText tone="danger">SOS from {incomingSos.userName}</AppText>
          <Button
            title="View on map"
            variant="secondary"
            onPress={() =>
              cameraRef.current?.easeTo({
                center: toLngLat(incomingSos),
                zoom: 14,
                duration: 400,
              })
            }
          />
        </View>
      ) : null}

      {!sharingOpen && !sheetOpen && !selected && locations.length === 0 ? (
        <View
          className="absolute left-5 right-5 items-center rounded-[14px] bg-white p-4"
          style={{ bottom: tabBarHeight + 76 }}
        >
          <AppText tone="muted">
            {(currentCircle?.members.length || 0) <= 1
              ? "Alone in this circle"
              : "No circle member is sharing a current location"}
          </AppText>
        </View>
      ) : null}

      {!sharingOpen && !selected ? (
        <Pressable
          onPress={() => setSheetOpen((open) => !open)}
          className="absolute left-5 right-5 rounded-t-[14px] bg-white p-4"
          style={{ bottom: tabBarHeight + 8 }}
        >
          <View className="h-1 w-10 self-center rounded-full bg-border" />
          <AppText variant="titleSm" className="mt-3">
            Members
          </AppText>
          {sheetOpen ? (
            <ScrollView className="max-h-52 mt-3">
              {(currentCircle?.members || []).map((member) => {
                const id = memberId(member);
                const memberUser =
                  typeof member.user === "string" ? null : member.user;
                const location = locations.find((item) => item.user.id === id);
                return (
                  <Pressable
                    key={id}
                    onPress={() => {
                      setSelected(location || null);
                      setSelectedMember(member);
                      setSheetOpen(false);
                    }}
                    className="py-3 border-t border-border"
                  >
                    <AppText>
                      {memberUser?.name || location?.user.name || "Member"}
                      {id === user?.id ? " (you)" : ""}
                    </AppText>
                    <AppText tone="muted" variant="caption">
                      {memberState(member, location)}
                    </AppText>
                    {location ? (
                      <AppText tone="muted" variant="caption">
                        Last update{" "}
                        {new Date(location.recordedAt).toLocaleString()}
                      </AppText>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </Pressable>
      ) : null}

      {selectedMember && !sharingOpen ? (
        <View
          className="absolute left-5 right-5 rounded-[14px] bg-white p-4"
          style={{ bottom: tabBarHeight + 8 }}
        >
          <AppText variant="titleSm">
            {typeof selectedMember.user === "string"
              ? selected?.user.name || "Member"
              : selectedMember.user.name}
          </AppText>
          <AppText tone="muted" variant="caption" className="mt-1">
            {memberState(selectedMember, selected || undefined)}
          </AppText>
          {selected ? (
            <AppText tone="muted" variant="caption" className="mt-1">
              Last updated {new Date(selected.recordedAt).toLocaleString()}
            </AppText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setSelected(null);
              setSelectedMember(null);
            }}
            className="absolute right-3 top-3 min-h-12 min-w-12 items-center justify-center"
          >
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
          {memberId(selectedMember) !== user?.id ? (
            <View className="mt-3 gap-2">
              {selectedMemberUser?.phone ? (
                <Button
                  title="Call"
                  variant="secondary"
                  onPress={() => {
                    void Linking.openURL(`tel:${selectedMemberUser.phone}`);
                  }}
                />
              ) : (
                <AppText tone="muted" variant="caption">
                  No phone number available
                </AppText>
              )}
              {selected ? (
                <Button
                  title="Directions"
                  variant="secondary"
                  onPress={() => {
                    void Linking.openURL(
                      `https://www.google.com/maps/dir/?api=1&destination=${selected.latitude},${selected.longitude}`,
                    );
                  }}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {sharingOpen ? (
        <View
          className="absolute left-5 right-5 rounded-[14px] bg-white p-4"
          style={{ bottom: tabBarHeight + 8 }}
        >
          <View className="flex-row items-center justify-between">
            <AppText variant="titleSm">Sharing</AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSharingOpen(false)}
              className="min-h-12 min-w-12 items-center justify-center"
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>
          <View className="mt-3 gap-2">
            <AppText tone="muted" variant="caption">
              {currentMember?.sharingEnabled
                ? currentMember.sharingUntil
                  ? `Sharing until ${new Date(currentMember.sharingUntil).toLocaleString()}`
                  : "Sharing until turned off"
                : "Sharing paused"}
            </AppText>
            <Button
              title="Share 15 minutes"
              loading={sharingLoading}
              onPress={() => setSharing(true, "15m")}
            />
            <Button
              title="Share 1 hour"
              variant="secondary"
              loading={sharingLoading}
              onPress={() => setSharing(true, "1h")}
            />
            <Button
              title="Share 8 hours"
              variant="secondary"
              loading={sharingLoading}
              onPress={() => setSharing(true, "8h")}
            />
            <Button
              title="Share until turned off"
              variant="secondary"
              loading={sharingLoading}
              onPress={() => setSharing(true, "until-off")}
            />
            <Button
              title="Pause sharing"
              variant="danger"
              loading={sharingLoading}
              onPress={() => setSharing(false, "off")}
            />
            <View className="mt-2 border-t border-border pt-3">
              <AppText tone="muted" variant="caption">
                {backgroundTrackingActive
                  ? "Background updates are active while a circle is sharing or an SOS is active."
                  : backgroundPermission === Location.PermissionStatus.GRANTED
                    ? "Background location is allowed. It starts while a circle is sharing or an SOS is active."
                    : "Sharing continues while DonReach is open. Enable background updates to keep sharing when you leave the app."}
              </AppText>
              {backgroundPermission !== Location.PermissionStatus.GRANTED ? (
                <View className="mt-2">
                  <Button
                    title={
                      backgroundCanAskAgain
                        ? "Enable background updates"
                        : "Open location settings"
                    }
                    variant="secondary"
                    onPress={
                      backgroundCanAskAgain
                        ? enableBackgroundUpdates
                        : () => {
                            void Linking.openSettings();
                          }
                    }
                  />
                </View>
              ) : null}
              {backgroundError ? (
                <AppText tone="danger" variant="caption" className="mt-2">
                  {backgroundError}
                </AppText>
              ) : null}
            </View>
          </View>
        </View>
      ) : null}

      {!sharingOpen && !selected && !sheetOpen ? (
        <Pressable
          accessibilityRole="button"
          onPress={sendCurrentLocation}
          className="absolute right-5 min-h-12 min-w-12 items-center justify-center rounded-full bg-reach-green"
          style={{ bottom: tabBarHeight + 88 }}
        >
          <Ionicons name="navigate-outline" size={24} color="#FFFFFF" />
        </Pressable>
      ) : null}
    </View>
  );
}
