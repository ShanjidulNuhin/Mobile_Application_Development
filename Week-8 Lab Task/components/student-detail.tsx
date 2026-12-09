// components/student-detail.tsx

import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useStudents } from "../context/students-context";
import { Student } from "../data/students";
import { showAlert } from "../services/alert";
import { api } from "../services/api";

interface StudentDetailProps {
    student: Student;
}

export default function StudentDetail({ student }: StudentDetailProps) {
    // Week 5: dispatch is available from the global context
    const { dispatch } = useStudents();

    // Feature 1: hold fresh student details refetched from GET /students/:id
    const [detail, setDetail] = useState<Student>(student);
    const [isFetching, setIsFetching] = useState(false);

    // Feature 2: edit mode state for updating bio via PATCH /students/:id
    const [isEditingBio, setIsEditingBio] = useState(false);
    const [bioDraft, setBioDraft] = useState(student.bio);
    const [isSavingBio, setIsSavingBio] = useState(false);

    // Refetch the student from GET /students/:id whenever the card opens or switches student
    useEffect(() => {
        setDetail(student);
        setIsEditingBio(false);
        setBioDraft(student.bio);

        let cancelled = false;
        setIsFetching(true);

        api.get<Student>(`/students/${student.id}`)
            .then(({ data }) => {
                if (!cancelled) {
                    setDetail(data);
                    setBioDraft(data.bio);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    console.error("Could not fetch student details:", err);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsFetching(false);
                }
            });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [student.id]);

    const handleStartEditBio = () => {
        setBioDraft(detail.bio);
        setIsEditingBio(true);
    };

    const handleCancelEditBio = () => {
        setBioDraft(detail.bio);
        setIsEditingBio(false);
    };

    const handleSaveBio = async () => {
        const trimmedBio = bioDraft.trim();
        if (!trimmedBio) {
            showAlert("Validation Error", "Bio cannot be empty.");
            return;
        }

        setIsSavingBio(true);
        try {
            const { data } = await api.patch<Student>(`/students/${detail.id}`, {
                bio: trimmedBio,
            });
            setDetail(data);
            dispatch({ type: "UPDATE_STUDENT", payload: data });
            setIsEditingBio(false);
        } catch {
            showAlert("Error", "Could not update bio. Is the server running?");
        } finally {
            setIsSavingBio(false);
        }
    };

    const removeStudent = async () => {
        try {
            await api.delete(`/students/${detail.id}`);
            // Only remove from context after the server confirms
            dispatch({ type: "REMOVE_STUDENT", payload: detail.id });
        } catch {
            showAlert("Error", "Could not remove student. Is the server running?");
        }
    };

    // Ask for confirmation, then remove the student from the global list.
    // Alert.alert does nothing in the web browser, so on web we use the
    // browser's own confirm dialog instead.
    const handleRemove = () => {
        const message = `Remove ${detail.name} from the directory?`;

        if (Platform.OS === "web") {
            if (window.confirm(message)) {
                removeStudent();
            }
            return;
        }

        Alert.alert("Remove Student", message, [
            { text: "Cancel", style: "cancel" },
            { text: "Remove", style: "destructive", onPress: removeStudent },
        ]);
    };

    return (
        <View style={styles.card}>
            {/* Header row: name + department + refresh indicator */}
            <View style={styles.headerRow}>
                <View style={styles.headerText}>
                    <Text style={styles.name}>{detail.name}</Text>
                    <Text style={styles.department}>{detail.department}</Text>
                </View>
                {isFetching && <ActivityIndicator size="small" color="#0D9488" />}
            </View>
            <Text style={styles.idBadge}>ID: {detail.studentId}</Text>

            <View style={styles.divider} />

            {/* Bio */}
            <View style={styles.bioHeaderRow}>
                <Text style={styles.sectionLabel}>About</Text>
                {!isEditingBio && (
                    <Pressable style={styles.editBioButton} onPress={handleStartEditBio}>
                        <Text style={styles.editBioButtonText}>Edit Bio</Text>
                    </Pressable>
                )}
            </View>

            {isEditingBio ? (
                <View style={styles.editBioContainer}>
                    <TextInput
                        style={styles.bioInput}
                        value={bioDraft}
                        onChangeText={setBioDraft}
                        multiline
                        editable={!isSavingBio}
                        placeholder="Enter student bio..."
                        placeholderTextColor="#94A3B8"
                    />
                    <View style={styles.editActionsRow}>
                        <Pressable style={styles.cancelButton} onPress={handleCancelEditBio} disabled={isSavingBio}>
                            <Text style={styles.cancelButtonText}>Cancel</Text>
                        </Pressable>
                        <Pressable style={styles.saveButton} onPress={handleSaveBio} disabled={isSavingBio}>
                            {isSavingBio ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.saveButtonText}>Save</Text>}
                        </Pressable>
                    </View>
                </View>
            ) : (
                <Text style={styles.bio}>{detail.bio}</Text>
            )}

            {/* Skills */}
            <Text style={styles.sectionLabel}>Skills</Text>
            <View style={styles.skillsRow}>
                {detail.skills.map((skill, index) => (
                    <View key={index} style={styles.skillBadge}>
                        <Text style={styles.skillText}>{skill}</Text>
                    </View>
                ))}
            </View>

            {/* Week 5: remove this student from the directory */}
            <Pressable style={styles.removeButton} onPress={handleRemove}>
                <Text style={styles.removeText}>Remove from Directory</Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        margin: 12,
        padding: 20,
        backgroundColor: "#FFFFFF",
        borderRadius: 14,
        elevation: 3,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
    },
    headerRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
    },
    headerText: {
        flex: 1,
    },
    name: {
        fontSize: 18,
        fontWeight: "bold",
        color: "#0D1F4E",
        marginBottom: 2,
    },
    department: {
        fontSize: 13,
        color: "#0D9488",
        marginBottom: 6,
    },
    idBadge: {
        fontSize: 11,
        color: "#0D9488",
        backgroundColor: "#E1F5EE",
        alignSelf: "flex-start",
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 20,
        overflow: "hidden",
        marginBottom: 14,
    },
    divider: {
        height: 1,
        backgroundColor: "#F1F5F9",
        marginBottom: 14,
    },
    bioHeaderRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 6,
    },
    sectionLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: "#94A3B8",
        textTransform: "uppercase",
        letterSpacing: 1,
        marginBottom: 6,
    },
    editBioButton: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
        backgroundColor: "#E1F5EE",
    },
    editBioButtonText: {
        fontSize: 11,
        fontWeight: "600",
        color: "#0D9488",
    },
    editBioContainer: {
        marginBottom: 14,
    },
    bioInput: {
        borderWidth: 1,
        borderColor: "#CBD5E1",
        borderRadius: 8,
        padding: 10,
        fontSize: 13,
        color: "#1E293B",
        backgroundColor: "#F8FAFC",
        minHeight: 72,
        textAlignVertical: "top",
    },
    editActionsRow: {
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: 8,
        marginTop: 8,
    },
    cancelButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: "#CBD5E1",
    },
    cancelButtonText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#64748B",
    },
    saveButton: {
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 6,
        backgroundColor: "#0D9488",
        minWidth: 64,
        alignItems: "center",
    },
    saveButtonText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    bio: {
        fontSize: 13,
        color: "#64748B",
        lineHeight: 20,
        marginBottom: 14,
    },
    skillsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    skillBadge: {
        backgroundColor: "#EFF6FF",
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: "#BFDBFE",
    },
    skillText: {
        fontSize: 12,
        color: "#1D4ED8",
        fontWeight: "500",
    },
    removeButton: {
        marginTop: 16,
        paddingVertical: 10,
        alignItems: "center",
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#EF4444",
    },
    removeText: {
        color: "#EF4444",
        fontSize: 13,
        fontWeight: "600",
    },
});
