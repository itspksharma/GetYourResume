import { create } from 'zustand';
import {
  blankWorkspace,
  workspaceSchema,
  parseBackup,
  type Workspace,
  type Profile,
  type ResumeVersion,
} from '@gyr/shared';
import { clearIdbWorkspace, readIdbWorkspace, writeIdbWorkspace } from './idb';
import { writeLinkedBackupFile } from './fileBackup';
export const STORAGE_KEY = 'getyourresume.workspace.v1';
type State = {
  data: Workspace;
  issue: string;
  blocked: boolean;
  raw: string | null;
  commit: (change: (data: Workspace) => Workspace) => boolean;
  setProfile: (profile: Profile) => boolean;
  saveVersion: (version: ResumeVersion) => boolean;
  removeVersion: (id: string) => void;
  importData: (raw: string) => void;
  reset: () => void;
  reload: () => void;
};
export function loadWorkspace(storage: Pick<Storage, 'getItem'>): {
  data: Workspace;
  issue: string;
  blocked: boolean;
  raw: string | null;
} {
  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
    return { data: raw ? parseBackup(raw) : blankWorkspace(), issue: '', blocked: false, raw };
  } catch {
    return {
      data: blankWorkspace(),
      issue:
        'Saved data could not be read. It has not been overwritten. Download the original before restoring a backup or clearing storage.',
      blocked: true,
      raw,
    };
  }
}
export const useWorkspace = create<State>((set, get) => ({
  ...loadWorkspace(localStorage),
  commit(change) {
    if (get().blocked) return false;
    try {
      const data = workspaceSchema.parse(change(structuredClone(get().data)));
      const raw = JSON.stringify(data);
      let localSaved = false;
      try {
        localStorage.setItem(STORAGE_KEY, raw);
        localSaved = true;
      } catch {
        localSaved = false;
      }
      if (!localSaved && typeof indexedDB === 'undefined') {
        set({
          issue:
            'Changes could not be saved. Storage may be full or disabled, or a field is too long. Export your data before leaving this page.',
        });
        return false;
      }
      void writeIdbWorkspace(raw).then((idbSaved) => {
        if (!localSaved && !idbSaved) {
          set({
            issue:
              'Changes could not be saved. Storage may be full or disabled, or a field is too long. Export your data before leaving this page.',
          });
        }
      });
      void writeLinkedBackupFile(raw);
      set({ data, raw, issue: '' });
      return true;
    } catch {
      set({
        issue:
          'Changes could not be saved. Storage may be full or disabled, or a field is too long. Export your data before leaving this page.',
      });
      return false;
    }
  },
  setProfile(profile) {
    return get().commit((data) => ({ ...data, profile }));
  },
  saveVersion(version) {
    return get().commit((data) => ({
      ...data,
      versions: [version, ...data.versions.filter((v) => v.id !== version.id)],
    }));
  },
  removeVersion(id) {
    get().commit((data) => ({ ...data, versions: data.versions.filter((v) => v.id !== id) }));
  },
  importData(raw) {
    const data = parseBackup(raw);
    const serialized = JSON.stringify(data);
    // Preserve the old serialized workspace before any explicit restore.
    const old = localStorage.getItem(STORAGE_KEY);
    if (old) localStorage.setItem(`${STORAGE_KEY}.recovery`, old);
    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // IndexedDB still persists large backups when localStorage quota is exceeded.
    }
    void writeIdbWorkspace(serialized);
    void writeLinkedBackupFile(serialized);
    set({ data, raw: serialized, issue: '', blocked: false });
  },
  reset() {
    const data = blankWorkspace();
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(`${STORAGE_KEY}.recovery`);
    void clearIdbWorkspace();
    set({ data, raw: null, issue: '', blocked: false });
  },
  reload() {
    set(loadWorkspace(localStorage));
  },
}));
// Hydrate from IndexedDB if localStorage was empty or cleared.
void readIdbWorkspace().then((idbRaw) => {
  if (!idbRaw) return;
  const state = useWorkspace.getState();
  if (state.blocked || state.raw) return;
  try {
    const data = parseBackup(idbRaw);
    try {
      localStorage.setItem(STORAGE_KEY, idbRaw);
    } catch {
      // Ignore localStorage quota errors when restoring from IndexedDB.
    }
    useWorkspace.setState({ data, raw: idbRaw, issue: '', blocked: false });
  } catch {
    // Ignore corrupted IndexedDB payload if localStorage is healthy.
  }
});
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY && event.newValue !== useWorkspace.getState().raw)
    useWorkspace.setState({
      blocked: true,
      issue:
        'Your workspace changed in another tab. Reload the saved workspace to avoid overwriting it. Export this tab first if needed.',
    });
});
export function download(name: string, content: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportWorkspace() {
  const state = useWorkspace.getState();
  const now = new Date().toISOString();
  state.commit((d) => ({ ...d, lastBackupAt: now }));
  download('GetYourResume-backup.json', JSON.stringify(useWorkspace.getState().data, null, 2));
}
export function needsBackupReminder(data: Workspace): boolean {
  const hasContent =
    Boolean(data.profile.personal.name.trim()) ||
    data.versions.length > 0 ||
    data.profile.experience.length > 0 ||
    data.profile.projects.length > 0;
  if (!hasContent) return false;
  if (!data.lastBackupAt) return true;
  const ageMs = Date.now() - Date.parse(data.lastBackupAt);
  return Number.isFinite(ageMs) && ageMs > 7 * 24 * 60 * 60 * 1000;
}
