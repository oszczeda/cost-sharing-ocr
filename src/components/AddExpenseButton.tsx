import { useReceiptDraft } from "@/hooks/use-receipt-amount";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

export default function AddExpenseButton() {
  const { amount, id } = useReceiptDraft();

  const handlePress = () => {
    router.push({
      pathname: "/add-expense",
      params: { amount, expenseId: id },
    });
  };

  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
      onPress={handlePress}
    >
      <Text style={styles.icon}>💸</Text>
      <Text style={styles.buttonText} numberOfLines={1}>
        Dodaj wydatek
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: "#1565c0",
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