import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import {
  addMedicalDocument,
  Condition,
  deleteMedicalDocument,
  getConditions,
  getCurrentUser,
  getMedicalDocuments,
  MedicalDocumentWithCondition,
} from '../../src/database/db';

const AUTH_ROUTE = '/auth' as unknown as Href;

interface PendingFile {
  uri: string;
  name: string;
  type: string;
}

export default function VaultScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [documents, setDocuments] = useState<MedicalDocumentWithCondition[]>([]);
  const [filterConditionId, setFilterConditionId] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [docDate, setDocDate] = useState(new Date().toISOString().slice(0, 10));
  const [linkedConditionId, setLinkedConditionId] = useState<number | null>(null);
  const [pendingFile, setPendingFile] = useState<PendingFile | null>(null);

  const loadVault = useCallback(
    async (activeFilter?: number | null) => {
      try {
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          router.replace(AUTH_ROUTE);
          return;
        }
        const filterVal = activeFilter !== undefined ? activeFilter : filterConditionId;
        const [conds, docs] = await Promise.all([
          getConditions(currentUser.id),
          getMedicalDocuments(filterVal ?? undefined),
        ]);
        setConditions(conds);
        setDocuments(docs);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not load reports.';
        Alert.alert('Error', msg);
      } finally {
        setLoading(false);
      }
    },
    [filterConditionId, router]
  );

  useFocusEffect(
    useCallback(() => {
      loadVault();
    }, [loadVault])
  );

  const handlePickPdf = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const asset = res.assets[0];
      setPendingFile({
        uri: asset.uri,
        name: asset.name || 'Lab_Report.pdf',
        type: asset.mimeType || 'application/pdf',
      });
      if (!title.trim()) {
        setTitle((asset.name || 'Lab Report').replace(/\.[^/.]+$/, ''));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to pick document.';
      Alert.alert('Document Picker Error', msg);
    }
  };

  const handlePickImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow photo library access to attach report images.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const asset = res.assets[0];
      setPendingFile({
        uri: asset.uri,
        name: asset.fileName || 'Lab_Photo.jpg',
        type: asset.mimeType || 'image/jpeg',
      });
      if (!title.trim()) {
        setTitle('Lab Report Photo');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to pick image.';
      Alert.alert('Image Picker Error', msg);
    }
  };

  const handleSaveDocument = async () => {
    if (saving) return;
    if (!pendingFile) {
      Alert.alert('Select a File', 'Please choose a PDF or image first.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Missing Title', 'Please enter a title for this report.');
      return;
    }

    setSaving(true);
    try {
      await addMedicalDocument({
        condition_id: linkedConditionId,
        title,
        source_uri: pendingFile.uri,
        file_name: pendingFile.name,
        file_type: pendingFile.type,
        document_date: docDate.trim() || new Date().toISOString().slice(0, 10),
      });
      setTitle('');
      setPendingFile(null);
      setLinkedConditionId(null);
      await loadVault();
      Alert.alert('Saved', 'Report stored in your vault.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save report.';
      Alert.alert('Save Failed', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDocument = async (doc: MedicalDocumentWithCondition) => {
    try {
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert('Unavailable', 'Document viewing is not supported on this device.');
        return;
      }
      await Sharing.shareAsync(doc.file_uri, {
        dialogTitle: doc.title,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to open report.';
      Alert.alert('Open Failed', msg);
    }
  };

  const handleDeleteDocument = (doc: MedicalDocumentWithCondition) => {
    Alert.alert('Delete Report', `Remove "${doc.title}" from your vault?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMedicalDocument(doc.id);
            await loadVault();
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Unable to delete report.';
            Alert.alert('Error', msg);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Add Lab Report</Text>
        <View style={styles.pickRow}>
          <Pressable style={styles.pickBtn} onPress={handlePickPdf}>
            <Ionicons name="document-text-outline" size={18} color="#0D9488" />
            <Text style={styles.pickBtnText}>Choose PDF</Text>
          </Pressable>
          <Pressable style={styles.pickBtn} onPress={handlePickImage}>
            <Ionicons name="image-outline" size={18} color="#0D9488" />
            <Text style={styles.pickBtnText}>Choose Photo</Text>
          </Pressable>
        </View>

        {pendingFile ? (
          <View style={styles.attachedBanner}>
            <Ionicons name="checkmark-circle" size={18} color="#059669" />
            <Text style={styles.attachedText} numberOfLines={1}>
              File ready: {pendingFile.name}
            </Text>
            <Pressable onPress={() => setPendingFile(null)} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color="#64748B" />
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.label}>Report Title</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="HbA1c Lab Panel"
          placeholderTextColor="#94A3B8"
        />

        <Text style={styles.label}>Report Date (YYYY-MM-DD)</Text>
        <TextInput
          style={styles.input}
          value={docDate}
          onChangeText={setDocDate}
          placeholder="2026-04-15"
          placeholderTextColor="#94A3B8"
        />

        <Text style={styles.label}>Link Condition (Optional)</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.pillRow}
        >
          <Pressable
            style={[styles.pill, linkedConditionId === null && styles.pillActive]}
            onPress={() => setLinkedConditionId(null)}
          >
            <Text style={[styles.pillText, linkedConditionId === null && styles.pillTextActive]}>
              General
            </Text>
          </Pressable>
          {conditions.map((c) => {
            const active = linkedConditionId === c.id;
            return (
              <Pressable
                key={c.id}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => setLinkedConditionId(c.id)}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>{c.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Pressable
          style={[styles.saveBtn, saving && styles.disabledBtn]}
          onPress={handleSaveDocument}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>Save to Vault</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Saved Reports</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.pillRow}
        >
          <Pressable
            style={[styles.pill, filterConditionId === null && styles.pillActive]}
            onPress={() => {
              setFilterConditionId(null);
              loadVault(null);
            }}
          >
            <Text style={[styles.pillText, filterConditionId === null && styles.pillTextActive]}>
              All
            </Text>
          </Pressable>
          {conditions.map((c) => {
            const active = filterConditionId === c.id;
            return (
              <Pressable
                key={c.id}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => {
                  setFilterConditionId(c.id);
                  loadVault(c.id);
                }}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>{c.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {documents.length === 0 ? (
          <Text style={styles.emptyText}>No reports stored yet.</Text>
        ) : (
          documents.map((doc) => {
            const isPdf = doc.file_type.includes('pdf');
            return (
              <View key={doc.id} style={styles.docRow}>
                <View style={styles.docIcon}>
                  <Ionicons name={isPdf ? 'document-text' : 'image'} size={20} color="#0D9488" />
                </View>
                <Pressable style={styles.flex} onPress={() => handleOpenDocument(doc)}>
                  <Text style={styles.docTitle}>{doc.title}</Text>
                  <Text style={styles.docMeta}>
                    {doc.condition_name || 'General'} • {doc.document_date} •{' '}
                    {isPdf ? 'PDF' : 'Photo'}
                  </Text>
                </Pressable>
                <Pressable onPress={() => handleOpenDocument(doc)} hitSlop={8}>
                  <Ionicons name="share-outline" size={20} color="#0D9488" />
                </Pressable>
                <Pressable onPress={() => handleDeleteDocument(doc)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={20} color="#94A3B8" />
                </Pressable>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 32, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  flex: { flex: 1 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  pickRow: { flexDirection: 'row', gap: 10 },
  pickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  pickBtnText: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  attachedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  attachedText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#065F46' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0F172A',
  },
  pillRow: { gap: 8, paddingVertical: 4 },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  pillText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  pillTextActive: { color: '#FFFFFF' },
  saveBtn: {
    marginTop: 14,
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.7 },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center', paddingVertical: 16 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  docIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  docMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
});
