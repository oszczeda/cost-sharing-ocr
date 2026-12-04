import AddExpenseButton from "@/components/AddExpenseButton";
import GroupBalanceButton from "@/components/GroupBalanceButton";
import RecordSettlementButton from "@/components/RecordSettlementButton";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ExpensesTabScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>💸 Wydatki i rozliczenia</Text>
        <Text style={styles.subtitle}>
          Dodawaj wydatki, sprawdzaj kto komu jest winien i rejestruj zwroty.
        </Text>

        <View style={styles.buttonsGroup}>
          <AddExpenseButton />
          <GroupBalanceButton />
          <RecordSettlementButton />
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