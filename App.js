import React, { useState, useEffect } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  Pressable,
  FlatList,
  Alert,
  StyleSheet
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const initialTasks = {
  study: { name: "Study 30 mins", max: 4, reward: 30 },
  exercise: { name: "Exercise 30 mins", max: 2, reward: 15 },
  read: { name: "Read 30 mins", max: 2, reward: 20 },
  hobby: { name: "Hobby 30 mins", max: 2, reward: 10 },
  brush: { name: "Brush Teeth", max: 2, reward: 4 },
  pray: { name: "Pray", max: 5, reward: 15 },
  language: { name: "Language", max: 1, reward: 10 },
  work: { name: "Work 30 mins", max: 5, reward: 8 }
};

const STORAGE_KEYS = {
  TASKS: "@daily_habit_tasks",
  BALANCE: "@daily_habit_balance",
  TRANSACTIONS: "@daily_habit_transactions",
  LAST_RESET: "@daily_habit_last_reset"
};

export default function App() {
  const [tasks, setTasks] = useState({});
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    (async () => {
      const storedTasks = await AsyncStorage.getItem(STORAGE_KEYS.TASKS);
      const storedBalance = await AsyncStorage.getItem(STORAGE_KEYS.BALANCE);
      const storedTransactions = await AsyncStorage.getItem(
        STORAGE_KEYS.TRANSACTIONS
      );
      const lastReset = await AsyncStorage.getItem(STORAGE_KEYS.LAST_RESET);
      const today = new Date().toDateString();

      if (!storedTasks || lastReset !== today) {
        const reset = generateResetTasks();
        setTasks(reset);
        await AsyncStorage.setItem(
          STORAGE_KEYS.TASKS,
          JSON.stringify(reset)
        );
        await AsyncStorage.setItem(STORAGE_KEYS.LAST_RESET, today);
      } else {
        setTasks(JSON.parse(storedTasks));
      }

      if (storedBalance) setBalance(Number(storedBalance));
      if (storedTransactions) setTransactions(JSON.parse(storedTransactions));

      const id = setInterval(async () => {
        const now = new Date();
        if (now.getHours() === 0 && now.getMinutes() === 0) {
          await performReset();
        }
      }, 60000);

      return () => clearInterval(id);
    })();
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.BALANCE, String(balance));
  }, [balance]);

  useEffect(() => {
    AsyncStorage.setItem(
      STORAGE_KEYS.TRANSACTIONS,
      JSON.stringify(transactions)
    );
  }, [transactions]);

  function generateResetTasks() {
    const reset = {};
    Object.keys(initialTasks).forEach((key) => {
      reset[key] = { ...initialTasks[key], used: 0 };
    });
    return reset;
  }

  async function performReset() {
    const reset = generateResetTasks();
    setTasks(reset);
    await AsyncStorage.setItem(
      STORAGE_KEYS.TASKS,
      JSON.stringify(reset)
    );
    await AsyncStorage.setItem(
      STORAGE_KEYS.LAST_RESET,
      new Date().toDateString()
    );
  }

  const handleDoTask = (key) => {
    const task = tasks[key];
    if (!task) return;
    if (task.used >= task.max) {
      Alert.alert("Limit reached", "You've already done this task the max times today.");
      return;
    }

    const newTasks = { ...tasks, [key]: { ...task, used: task.used + 1 } };
    setTasks(newTasks);

    const newBalance = balance + task.reward;
    setBalance(newBalance);

    const tx = {
      type: "earn",
      amount: task.reward,
      detail: task.name,
      at: new Date().toISOString()
    };
    setTransactions([tx, ...transactions]);
  };

  const buyItem = () => {
    if (balance < 50) {
      Alert.alert("Not enough funds", "You need £50 to buy 1 hour free time.");
      return;
    }
    const newBalance = balance - 50;
    setBalance(newBalance);
    const tx = {
      type: "spend",
      amount: 50,
      detail: "1 Hour Free Time",
      at: new Date().toISOString()
    };
    setTransactions([tx, ...transactions]);
    Alert.alert("Purchase complete", "You've bought 1 hour free time.");
  };

  const renderTask = ({ item }) => {
    const key = item[0];
    const t = item[1];
    return (
      <View style={styles.taskCard}>
        <Text style={styles.taskTitle}>{t.name}</Text>
        <Text style={styles.taskMeta}>{t.used} / {t.max} times today</Text>
        <Text style={styles.taskMeta}>Reward: £{t.reward}</Text>
        <Pressable
          style={[styles.button, t.used >= t.max && styles.buttonDisabled]}
          onPress={() => handleDoTask(key)}
          disabled={t.used >= t.max}
        >
          <Text style={styles.buttonText}>
            {t.used >= t.max ? "Maxed" : "Do Task"}
          </Text>
        </Pressable>
      </View>
    );
  };

  const renderTx = ({ item }) => (
    <View style={styles.txRow}>
      <Text style={styles.txText}>
        {item.type === 'earn' ? '+' : '-'}£{item.amount} — {item.detail}
      </Text>
      <Text style={styles.txDate}>
        {new Date(item.at).toLocaleString()}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.header}>Atomic Habits — Mobile</Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bank</Text>
          <Text style={styles.balance}>Balance: £{balance}</Text>
          <Pressable
            style={[styles.button, balance < 50 && styles.buttonDisabled]}
            onPress={buyItem}
            disabled={balance < 50}
          >
            <Text style={styles.buttonText}>Buy 1 Hour Free Time — £50</Text>
          </Pressable>
          <Text style={[styles.sectionTitle, { marginTop: 12 }]}>
            Transactions
          </Text>
          <FlatList
            data={transactions}
            keyExtractor={(_, i) => String(i)}
            renderItem={renderTx}
            style={{ maxHeight: 200 }}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Tasks</Text>
          <FlatList
            data={Object.entries(tasks)}
            renderItem={renderTask}
            keyExtractor={(item) => item[0]}
          />

          <Pressable
            style={[styles.button, { marginTop: 12 }]}
            onPress={performReset}
          >
            <Text style={styles.buttonText}>Reset Daily Tasks Now</Text>
          </Pressable>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 16 },
  header: { fontSize: 22, fontWeight: "700", marginBottom: 12 },
  section: { marginBottom: 18 },
  sectionTitle: { fontSize: 18, fontWeight: "600", marginBottom: 8 },
  balance: { fontSize: 20, fontWeight: "700", marginBottom: 8 },
  taskCard: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#eee",
    marginBottom: 10
  },
  taskTitle: { fontSize: 16, fontWeight: "600" },
  taskMeta: { fontSize: 13, color: "#555", marginTop: 4 },
  button: {
    marginTop: 8,
    backgroundColor: "#111827",
    padding: 10,
    borderRadius: 8,
    alignItems: "center"
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: "#fff", fontWeight: "600" },
  txRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: "#f1f1f1"
  },
  txText: { fontSize: 14 },
  txDate: { fontSize: 11, color: "#666", marginTop: 4 }
});