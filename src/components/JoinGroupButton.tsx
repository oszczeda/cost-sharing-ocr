import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

export default function JoinGroupButton() {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
      onPress={() => router.push("/join-group")}
    >
      <Text style={styles.icon}>🔗</Text>
      <Text style={styles.buttonText} numberOfLines={1}>
        Dołącz do grupy
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: "#0288d1",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
  },
  buttonPressed: { opacity: 0.8 },
  icon: { fontSize: 18 },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "center",
  },
});