type FileWritable = {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
};

export type LinkedFileHandle = {
  name: string;
  createWritable: () => Promise<FileWritable>;
};

type SavePickerWindow = Window & {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<LinkedFileHandle>;
};

let linkedHandle: LinkedFileHandle | null = null;

export function supportsFileSystemSync(): boolean {
  return typeof window !== 'undefined' && typeof (window as SavePickerWindow).showSaveFilePicker === 'function';
}

export function getLinkedBackupName(): string | null {
  return linkedHandle?.name ?? null;
}

export async function linkBackupFile(initialJson: string): Promise<string | null> {
  const picker = (window as SavePickerWindow).showSaveFilePicker;
  if (!picker) return null;
  const handle = await picker({
    suggestedName: 'GetYourResume-backup.json',
    types: [{ description: 'JSON backup', accept: { 'application/json': ['.json'] } }],
  });
  linkedHandle = handle;
  await writeLinkedBackupFile(initialJson);
  return handle.name;
}

export function unlinkBackupFile(): void {
  linkedHandle = null;
}

export async function writeLinkedBackupFile(json: string): Promise<boolean> {
  if (!linkedHandle) return false;
  try {
    const writable = await linkedHandle.createWritable();
    await writable.write(json);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}
