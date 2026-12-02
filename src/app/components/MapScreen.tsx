import { useBottomModal } from "@/hooks/useBottomModal";
import { MarkerData } from "@/types";
import { MaterialIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { LatLng, LongPressEvent } from "react-native-maps";

import { colors } from "@/constants/colors";
import { useDatabase } from "@/contexts/DatabaseContext";
import { useLocation } from "@/hooks/useLocation";
import { useProximityNotifications } from "@/hooks/useProximityNotifications";
import { useFocusEffect } from "expo-router";
import CreateMarkerModal from "./markers/CreateMarkerModal";
import CustomMarker from "./markers/CustomMarker";
import MarkerModal from "./markers/MarkerModal";
import MarkerTitle from "./markers/MarkerModalTitle";

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const { markers, addMarker, deleteMarker, renameMarker } = useDatabase();
  const [selectedMarker, setSelectedMarker] = useState<MarkerData | null>(null);
  const [tempCoordinate, setTempCoordinate] = useState<LatLng | null>(null);
  const [markersVersion, setMarkersVersion] = useState(0);
  const {
    location,
    error: locationError,
    isLoading: isLoadingLocation,
    retry: retryLocation,
  } = useLocation();

  useProximityNotifications({
    location,
    markers,
    config: { thresholdMeters: 100, hysteresisMeters: 20 },
  });

  useFocusEffect(
    useCallback(() => {
      setMarkersVersion((v) => v + 1);
    }, []),
  );

  const { BottomModal, open, close } = useBottomModal();

  const goToMyLocation = useCallback(async () => {
    if (location) {
      mapRef.current?.animateToRegion(
        {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        },
        1000,
      );
      return;
    }

    // fallback, если первый апдейт ещё не пришёл
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== "granted") {
        const { status: reqStatus } =
          await Location.requestForegroundPermissionsAsync();
        if (reqStatus !== "granted") {
          Alert.alert("Ошибка", "Отказано в доступе к геолокации.");
          return;
        }
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      mapRef.current?.animateToRegion(
        {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        },
        1000,
      );
    } catch (e) {
      console.error("goToMyLocation failed:", e);
      Alert.alert("Ошибка", "Не удалось определить местоположение.");
    }
  }, [location]);

  useEffect(() => {
    goToMyLocation();
  }, []);

  const handleLongPress = (event: LongPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setSelectedMarker(null);
    setTempCoordinate({ latitude, longitude });
    open();
  };

  const handleMarkerPress = (marker: MarkerData) => {
    setTempCoordinate(null);
    setSelectedMarker(marker);
    open();
  };

  const handleSaveNewMarker = (name: string, coordinate: LatLng) => {
    addMarker(coordinate.latitude, coordinate.longitude, name);
    closeModal();
  };

  const closeModal = () => {
    close();
    setTempCoordinate(null);
    setSelectedMarker(null);
  };

  const handleRenameMarker = (markerId: number, newName: string) => {
    renameMarker(markerId, newName);
  };

  return (
    <>
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          showsUserLocation={true}
          showsMyLocationButton={false}
          onLongPress={handleLongPress}
          style={styles.map}
          toolbarEnabled={false}
        >
          {markers.map((marker) => (
            <CustomMarker
              key={`${marker.id}-${markersVersion}`}
              marker={marker}
              onPress={() => handleMarkerPress(marker)}
            />
          ))}
        </MapView>

        <TouchableOpacity
          style={styles.locationButton}
          onPress={goToMyLocation}
          activeOpacity={0.7}
        >
          {isLoadingLocation ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <MaterialIcons
              name="my-location"
              size={24}
              color={colors.primary}
            />
          )}
        </TouchableOpacity>
      </View>

      <BottomModal
        title={
          tempCoordinate ? (
            "Добавление маркера"
          ) : selectedMarker ? (
            <MarkerTitle
              marker={selectedMarker}
              onRename={handleRenameMarker}
            />
          ) : (
            "Управление маркером"
          )
        }
        onClose={closeModal}
      >
        {tempCoordinate ? (
          <CreateMarkerModal
            coordinate={tempCoordinate}
            onSave={handleSaveNewMarker}
            onCancel={closeModal}
          />
        ) : (
          selectedMarker && (
            <MarkerModal
              marker={selectedMarker}
              onDelete={(id) => {
                deleteMarker(id);
                closeModal();
              }}
            />
          )
        )}
      </BottomModal>
    </>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    height: "100%",
    width: "100%",
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  locationButton: {
    position: "absolute",
    bottom: 30,
    right: 20,
    backgroundColor: colors.foreground,
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    elevation: 5,
  },
});
