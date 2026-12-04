import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

export default function ManageGroupsButton() {
    const handlePress = () => {
        router.push("/manage-groups");
    };

    return (
        <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={handlePress}
        >
            <Text style={styles.buttonText}>👥 Zarządzaj grupami</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        backgroundColor: "#6a1b9a",
        paddingVertical: 14,
        paddingHorizontal: 28,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
    },
    buttonPressed: {
        opacity: 0.8,
    },
    buttonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
});