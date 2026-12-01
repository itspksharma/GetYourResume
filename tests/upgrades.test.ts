import { describe, expect, it } from 'vitest';
import {
  blankProfile,
  createVersion,
  extractSkills,
  parseBackup,
  standardCoverLetter,
  workspaceSchema,
} from '@gyr/shared';
import { resumeDocxBlob } from '../apps/web/src/features/resume/ResumeDOCX';

describe('Resume v2 upgrades', () => {
  it('supports density, coverLetter, and application tracker fields while preserving legacy compatibility', () => {
    const profile = blankProfile();
    profile.personal.name = 'Alex Morgan';
    const version = createVersion(profile, 'Frontend Engineer', 'Acme Corp');
    expect(version.density).toBe('standard');
    expect(version.status).toBe('draft');

    const updated = {
      ...version,
      density: 'compact' as const,
      status: 'applied' as const,
      appliedAt: '2026-12-01',
      notes: 'Referred by team lead',
      coverLetter: 'Dear Hiring Manager, ...',
    };
    const ws = workspaceSchema.parse({
      schemaVersion: 1,
      profile,
      versions: [updated],
      job: '',
      theme: 'light',
      aiEnabled: true,
      sample: false,
      lastBackupAt: '2026-12-01T10:00:00.000Z',
    });
    expect(ws.versions[0].density).toBe('compact');
    expect(ws.versions[0].status).toBe('applied');

    // Legacy version without new optional fields still parses cleanly.
    const legacy = parseBackup(
      JSON.stringify({
        schemaVersion: 1,
        profile,
        versions: [
          {
            id: version.id,
            name: version.name,
            role: version.role,
            company: version.company,
            template: 'classic',
            paper: 'A4',
            profile,
            sections: version.sections,
            hidden: [],
            updatedAt: version.updatedAt,
          },
        ],
        job: '',
        theme: 'light',
        aiEnabled: true,
        sample: false,
      }),
    );
    expect(legacy.versions).toHaveLength(1);
  });

  it('generates an offline cover letter from supplied profile and role details', () => {
    const profile = blankProfile();
    profile.personal.name = 'Priya Nair';
    profile.technicalSkills = ['TypeScript', 'React', 'Node.js'];
    const version = createVersion(profile, 'Software Engineer', 'Northwind');
    const letter = standardCoverLetter(version);
    expect(letter).toContain('Northwind');
    expect(letter).toContain('Software Engineer');
    expect(letter).toContain('Priya Nair');
    expect(letter).toContain('TypeScript');
  });

  it('recognizes broadened domain skills in matching dictionary', () => {
    const skills = extractSkills(
      'Looking for GCP, Terraform, Product Management, and Google Analytics (GA4) experience.',
    );
    expect(skills).toEqual(
      expect.arrayContaining(['GCP', 'Terraform', 'Product management', 'Google Analytics']),
    );
  });

  it('generates a valid DOCX resume blob', async () => {
    const profile = blankProfile();
    profile.personal.name = 'Alex Morgan';
    profile.personal.email = 'alex@example.com';
    profile.summary = 'Engineer building reliable web applications.';
    profile.technicalSkills = ['TypeScript', 'React'];
    const version = createVersion(profile, 'Frontend Engineer', 'Acme');
    const blob = await resumeDocxBlob(version);
    expect(blob.size).toBeGreaterThan(1000);
    expect(blob.type).toContain('wordprocessingml');
  });
});
