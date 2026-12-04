import CreateGroupButton from "@/components/CreateGroupButton";
import InviteCodeButton from "@/components/InviteCodeButton";
import JoinGroupButton from "@/components/JoinGroupButton";
import ManageGroupsButton from "@/components/ManageGroupsButton";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function GroupsTabScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>👥 Grupy</Text>
        <Text style={styles.subtitle}>
          Twórz grupy rozliczeniowe, dołączaj kodem i zarządzaj członkostwem.
        </Text>

        <View style={styles.buttonsGroup}>
          <CreateGroupButton />
          <JoinGroupButton />
          <InviteCodeButton />
          <ManageGroupsButton />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  container: { padding: 20, paddingTop: 32, gap: 16 },
  title: { fontSize: 22, fontWeight: "700", textAlign: "center" },
  subtitle: { fontSize: 14, color: "#666", textAlign: "center" },
  buttonsGroup: { width: "100%", gap: 12, marginTop: 8 },
});