import { useReceiptDraft } from "@/hooks/use-receipt-amount";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

export default function AssignAmountButton() {
    const { amount, id } = useReceiptDraft();
    const disabled = !amount.trim();
    const handlePress = () => {
        router.push({ pathname: "/assign-amount", params: { amount, expenseId: id } });
    };

    return (
        <Pressable
            style={({ pressed }) => [styles.button, (pressed || disabled) && styles.buttonPressed]}
            accessibilityRole="button"
            disabled={disabled}
            onPress={handlePress}
        >
            <Text style={styles.buttonText}>Przypisz kwotę do grupy</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        backgroundColor: "#2e7d32",
        paddingVertical: 14,
        paddingHorizontal: 28,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        minWidth: 180,
        width: "100%",
    },
    buttonPressed: {
        opacity: 0.55,
    },
    buttonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
});