import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { CloudSchoolRecord } from '../types';
import { PersistedState } from './storage';

/**
 * Formats an ISO timestamp as DD/MM/YYYY HH:MM in local time
 */
export function formatSyncTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'अभी तक सिंक नहीं';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'अभी तक सिंक नहीं';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export interface SyncResult {
  ok: boolean;
  message: string;
  syncedAt?: string;
  missingProfileField?: boolean;
}

/**
 * Upserts the school's offline student + marks dataset into Supabase `school_exam_sync`
 * on conflict `(udise_code, academic_session)`.
 */
export async function syncSchoolDataToCloud(state: PersistedState): Promise<SyncResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      message:
        'इंटरनेट कनेक्शन बंद है (Offline)। आपका डेटा डिवाइस में सुरक्षित है — इंटरनेट आने पर पुनः सिंक करें।',
    };
  }

  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      message:
        'Supabase कॉन्फ़िगर नहीं है। कृपया प्रोजेक्ट के .env फ़ाइल में VITE_SUPABASE_URL और VITE_SUPABASE_ANON_KEY सेट करें।',
    };
  }

  const { school, students, marks, settings } = state;
  const udise = (school.udiseCode ?? '').trim();
  const block = (school.block ?? '').trim();
  const cluster = (school.cluster ?? '').trim();
  const schoolName = (school.schoolName ?? '').trim();
  const district = (school.district ?? '').trim();
  const session = (school.session ?? '').trim() || '2025-26';

  const missing: string[] = [];
  if (!udise) missing.push('यूडाइस कोड (UDISE Code)');
  if (!block) missing.push('विकासखंड (Block)');
  if (!cluster) missing.push('संकुल (Cluster)');
  if (!schoolName) missing.push('स्कूल का नाम (School Name)');

  if (missing.length > 0) {
    return {
      ok: false,
      missingProfileField: true,
      message: `ऑनलाइन सिंक के लिए कृपया पहले सेटिंग्स में ये विवरण भरें: ${missing.join(', ')}।`,
    };
  }

  const nowIso = new Date().toISOString();

  try {
    const { error } = await supabase.from('school_exam_sync').upsert(
      {
        udise_code: udise,
        academic_session: session,
        district,
        block,
        cluster,
        school_name: schoolName,
        total_students: students.length,
        students_data: students,
        marks_data: marks,
        settings_data: settings,
        updated_at: nowIso,
      },
      { onConflict: 'udise_code,academic_session' }
    );

    if (error) {
      return {
        ok: false,
        message: `क्लाउड सिंक विफल रहा: ${error.message} (आपका लोकल डेटा पूरी तरह सुरक्षित है।)`,
      };
    }

    return {
      ok: true,
      syncedAt: nowIso,
      message: `सफलतापूर्वक क्लाउड पर सिंक हो गया! (${students.length} विद्यार्थी • UDISE: ${udise})`,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'नेटवर्क त्रुटि';
    return {
      ok: false,
      message: `सिंक करने में त्रुटि हुई: ${errMsg} (आपका लोकल डेटा सुरक्षित है।)`,
    };
  }
}

export interface FetchSchoolsResult {
  ok: boolean;
  records: CloudSchoolRecord[];
  message?: string;
}

/**
 * Fetches all synced school rows from Supabase `school_exam_sync` for Block/Cluster Admin view.
 */
export async function fetchAllSyncedSchools(): Promise<FetchSchoolsResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      records: [],
      message: 'इंटरनेट उपलब्ध नहीं है। क्लाउड से रिपोर्ट लाने के लिए कृपया ऑनलाइन कनेक्ट करें।',
    };
  }

  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      records: [],
      message:
        'Supabase सेटअप नहीं है। कृपया .env में VITE_SUPABASE_URL और VITE_SUPABASE_ANON_KEY जोड़ें।',
    };
  }

  try {
    const { data, error } = await supabase
      .from('school_exam_sync')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      return {
        ok: false,
        records: [],
        message: `डेटा फेच करने में त्रुटि: ${error.message}`,
      };
    }

    const rows = (data ?? []) as CloudSchoolRecord[];
    return {
      ok: true,
      records: rows,
    };
  } catch (err) {
    return {
      ok: false,
      records: [],
      message: `नेटवर्क त्रुटि: ${err instanceof Error ? err.message : 'कनेक्शन विफल'}`,
    };
  }
}

/**
 * Deletes a synced school record by ID (used by Block/Cluster Admin to remove test/duplicate session rows).
 */
export async function deleteSyncedSchoolRecord(
  id: string
): Promise<{ ok: boolean; message?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase कॉन्फ़िगर नहीं है।' };
  }
  try {
    const { error } = await supabase
      .from('school_exam_sync')
      .delete()
      .eq('id', id);
    if (error) {
      return { ok: false, message: `रिकॉर्ड हटाने में त्रुटि: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'रिकॉर्ड हटाने में त्रुटि हुई।',
    };
  }
}
