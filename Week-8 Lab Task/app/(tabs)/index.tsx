import { router } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import StudentItem from "@/components/student-item";
import { Student } from "@/data/students";
import { SafeAreaView } from "react-native-safe-area-context";
import SearchBar from "@/components/search-bar";
import { useCallback, useEffect, useRef, useState } from "react";
// NEW: import the StudentDetail component to show student details when selected
import StudentDetail from "@/components/student-detail";
// NEW (Week 5): read the student list from the global context
import { useStudents } from "@/context/students-context";
// NEW (Week 6): custom debounce hook
import { useDebounce } from "@/hooks/use-debounce";
import { api } from "@/services/api";

/*
 * Server-side search vs. client-side filtering trade-offs:
 *
 * 1. Server-side search (`GET /students?q=...`):
 *    - Pros: Scales to large datasets because the client only downloads matching records,
 *      reducing memory usage, payload size, and client CPU work. Search logic lives in one
 *      place on the backend and stays consistent across all clients.
 *    - Cons: Adds network latency on every query (mitigated here with useDebounce),
 *      requires an active connection to the server, and increases server request load.
 *
 * 2. Client-side filtering (`students.filter(...)` in memory):
 *    - Pros: Instantaneous results with zero network round-trips, works offline once data
 *      is loaded, and places no extra query load on the server.
 *    - Cons: Requires downloading the entire dataset upfront, which becomes slow and
 *      memory-heavy if the directory grows to thousands of records.
 */

export default function HomeScreen() {
    // State 1: the current search query
    const [query, setQuery] = useState<string>("");

    // NEW (Week 6): a ref to the search TextInput, so we can focus it from code
    const searchRef = useRef<TextInput>(null);

    // NEW (Week 6): focus the search bar 300ms after mount (lets the tab animation finish)
    useEffect(() => {
        const timer = setTimeout(() => {
            searchRef.current?.focus();
        }, 300);
        return () => clearTimeout(timer);
    }, []); // [] — run once on mount only

    // NEW (Week 6): debounce the query. The API search only runs 300ms after typing stops
    const debouncedQuery = useDebounce(query, 300);

    // NEW (Week 5 / Week 8): read students, loading, and error states from the global context
    const { students, isLoading, error } = useStudents();

    // Feature 3: server-side search results and status
    const [searchResults, setSearchResults] = useState<Student[] | null>(null);
    const [isSearching, setIsSearching] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const hasSearchedRef = useRef(false);

    // NEW: State 2: the currently selected student (null = none selected)
    const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

    // NEW: Toggle selection: tap same student to select and deselect
    // NEW (Week 6): useCallback. Empty deps are correct: only the stable setter is used
    const handleSelect = useCallback((student: Student) => {
        setSelectedStudent((prev) => (prev?.id === student.id ? null : student));
    }, []);

    // NEW (Week 5): derive the selected student from the global list.
    // If the selected student was removed, this becomes null and the
    // detail panel closes on its own.
    const selected = students.find((s) => s.id === selectedStudent?.id) ?? null;

    // Feature 3: send debouncedQuery to GET /students?q=... instead of filtering client-side
    useEffect(() => {
        if (debouncedQuery.trim().length > 0) {
            hasSearchedRef.current = true;
        }

        // Skip duplicate initial fetch on mount; StudentsProvider already loaded /students
        if (!hasSearchedRef.current) {
            setSearchResults(null);
            setSearchError(null);
            return;
        }

        let cancelled = false;
        setIsSearching(true);
        setSearchError(null);

        api.get<Student[]>("/students", { params: { q: debouncedQuery } })
            .then(({ data }) => {
                if (!cancelled) {
                    setSearchResults(data);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setSearchError("Could not search students. Is the server running?");
                    console.error(err);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsSearching(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [debouncedQuery, students]);

    const displayedStudents = searchResults ?? students;

    // Loading state: waiting for the server
    if (isLoading) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
                <ActivityIndicator size="large" color="#0D9488" />
                <Text style={{ marginTop: 12, color: "#64748B" }}>Loading students...</Text>
            </View>
        );
    }

    // Error state: the server is unreachable or crashed
    if (error) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24 }}>
                <Text style={{ fontSize: 18, fontWeight: "bold", color: "#EF4444" }}>Connection Error</Text>
                <Text style={{ color: "#64748B", marginTop: 8, textAlign: "center" }}>{error}</Text>
            </View>
        );
    }

    return (
        // View is the container that contains the list of students.
        <SafeAreaView style={styles.container}>
            <View style={styles.titleBar}>
                <Text style={styles.title}>Student Directory</Text>
                {/* NEW (Week 5): navigate to the AddStudent screen, no prop passing needed */}
                <Pressable style={styles.addButton} onPress={() => router.push("/(tabs)/add-student")}>
                    <Text style={styles.addButtonText}>+ Add</Text>
                </Pressable>
            </View>

            {/* update the value and onChangeText function in the Search Bar */}
            <SearchBar ref={searchRef} value={query} onChangeText={setQuery} />

            {isSearching && (
                <View style={styles.searchStatus}>
                    <ActivityIndicator size="small" color="#0D9488" />
                    <Text style={styles.searchStatusText}>Searching...</Text>
                </View>
            )}

            {searchError && (
                <View style={styles.searchErrorBox}>
                    <Text style={styles.searchErrorText}>{searchError}</Text>
                </View>
            )}

            <FlatList
                data={displayedStudents}
                keyExtractor={(item) => item.id}
                // NEW: update the onPress handler to toggle selection and pass isSelected prop to StudentItem
                // and the isSelected prop is used to conditionally style the selected student item in the list (e.g., highlight it)
                renderItem={({ item }) => <StudentItem student={item} onPress={handleSelect} isSelected={selectedStudent?.id === item.id} />}
                ListEmptyComponent={
                    <View style={styles.empty}>
                        <Text style={styles.emptyText}>{`No students match "${query}"`}</Text>
                    </View>
                }
            />

            {/* NEW: Detail panel — only shown when a student is selected */}
            {selected && <StudentDetail student={selected} />}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F0F4F8",
    },
    titleContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    stepContainer: {
        gap: 8,
        marginBottom: 8,
    },
    reactLogo: {
        height: 178,
        width: 290,
        bottom: 0,
        left: 0,
        position: "absolute",
    },
    titleBar: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 14,
        backgroundColor: "#0D1F4E",
    },
    title: {
        fontSize: 20,
        fontWeight: "bold",
        color: "#FFFFFF",
    },
    addButton: {
        backgroundColor: "#0D9488",
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 8,
    },
    addButtonText: {
        color: "#FFFFFF",
        fontWeight: "700",
        fontSize: 13,
    },
    count: {
        fontSize: 12,
        color: "#CCFBF1",
    },
    searchStatus: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 6,
        backgroundColor: "#F8FAFC",
    },
    searchStatusText: {
        fontSize: 12,
        color: "#64748B",
    },
    searchErrorBox: {
        backgroundColor: "#FEF2F2",
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    searchErrorText: {
        fontSize: 12,
        color: "#EF4444",
        textAlign: "center",
    },
    empty: {
        padding: 40,
        alignItems: "center",
    },
    emptyText: {
        fontSize: 14,
        color: "#94A3B8",
    },
});
