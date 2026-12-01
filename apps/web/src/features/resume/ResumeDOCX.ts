import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
  convertInchesToTwip,
} from 'docx';
import { sectionLabels, type Entry, type ResumeVersion, type Section } from '@gyr/shared';
import { densityPresets } from './templates';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function resumeDocxBlob(v: ResumeVersion): Promise<Blob> {
  const p = v.profile;
  const preset = densityPresets[v.density || 'standard'];
  const font = v.template === 'classic' ? 'Times New Roman' : 'Arial';
  const sizeHalfPt = Math.round(preset.bodySize * 2);
  const marginTwip = Math.round((preset.margin / 72) * 1440);
  const isCentered = v.template === 'classic';
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      alignment: isCentered ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [new TextRun({ text: p.personal.name || 'Your Name', bold: true, size: 40, font })],
    }),
  );

  if (p.personal.title.trim()) {
    children.push(
      new Paragraph({
        alignment: isCentered ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 60 },
        children: [new TextRun({ text: p.personal.title.trim(), size: sizeHalfPt + 2, font })],
      }),
    );
  }

  const contact = [p.personal.email, p.personal.phone, p.personal.location].filter(Boolean).join(' | ');
  if (contact) {
    children.push(
      new Paragraph({
        alignment: isCentered ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 40 },
        children: [new TextRun({ text: contact, size: sizeHalfPt - 2, font })],
      }),
    );
  }

  const links = (['linkedin', 'github', 'portfolio'] as const)
    .map((k) => p.personal[k])
    .filter(Boolean);
  if (links.length) {
    children.push(
      new Paragraph({
        alignment: isCentered ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 140 },
        border: { bottom: { color: '000000', size: 6, style: BorderStyle.SINGLE, space: 6 } },
        children: [new TextRun({ text: links.join('  •  '), size: sizeHalfPt - 2, font })],
      }),
    );
  }

  const addSectionHeading = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: preset.sectionGap * 14, after: 80 },
        border: { bottom: { color: '555555', size: 4, style: BorderStyle.SINGLE, space: 3 } },
        children: [new TextRun({ text: title.toUpperCase(), bold: true, size: sizeHalfPt, font })],
      }),
    );
  };

  const addEntry = (e: Entry) => {
    const dates = [e.start, e.end].filter(Boolean).join(' – ');
    if (e.title || dates) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          children: [
            new TextRun({ text: e.title || '', bold: true, size: sizeHalfPt, font }),
            ...(dates ? [new TextRun({ text: `   (${dates})`, size: sizeHalfPt - 2, font })] : []),
          ],
        }),
      );
    }
    const meta = [e.organization, e.location].filter(Boolean).join(' · ');
    if (meta) {
      children.push(
        new Paragraph({
          spacing: { after: 20 },
          children: [new TextRun({ text: meta, italics: true, size: sizeHalfPt - 1, font })],
        }),
      );
    }
    if (e.url) {
      children.push(
        new Paragraph({
          spacing: { after: 30 },
          children: [new TextRun({ text: e.url, size: sizeHalfPt - 2, font })],
        }),
      );
    }
    for (const line of e.description.split('\n').filter((s) => s.trim())) {
      const cleaned = line.replace(/^\s*[•*-]\s*/, '');
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 30 },
          children: [new TextRun({ text: cleaned, size: sizeHalfPt, font })],
        }),
      );
    }
  };

  for (const s of v.sections as Section[]) {
    if (v.hidden.includes(s)) continue;
    if (s === 'summary') {
      const text = p.summary || p.objective;
      if (!text.trim()) continue;
      addSectionHeading(sectionLabels.summary);
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [new TextRun({ text: text.trim(), size: sizeHalfPt, font })],
        }),
      );
      continue;
    }
    if (s === 'skills') {
      if (!p.technicalSkills.length && !p.softSkills.length) continue;
      addSectionHeading(sectionLabels.skills);
      if (p.technicalSkills.length) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: p.technicalSkills.join(' · '), size: sizeHalfPt, font })],
          }),
        );
      }
      if (p.softSkills.length) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [new TextRun({ text: p.softSkills.join(' · '), size: sizeHalfPt, font })],
          }),
        );
      }
      continue;
    }
    const entries = p[s].filter((e) => e.title || e.organization || e.description || e.url);
    if (!entries.length) continue;
    addSectionHeading(sectionLabels[s]);
    for (const e of entries) addEntry(e);
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size:
              v.paper === 'Letter'
                ? { width: convertInchesToTwip(8.5), height: convertInchesToTwip(11) }
                : { width: convertInchesToTwip(8.27), height: convertInchesToTwip(11.69) },
            margin: { top: marginTwip, right: marginTwip, bottom: marginTwip, left: marginTwip },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

export async function downloadResumeDOCX(version: ResumeVersion) {
  const blob = await resumeDocxBlob(version);
  const base = version.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Resume';
  triggerDownload(blob, `${base}.docx`);
}

export async function downloadCoverLetterDOCX(version: ResumeVersion) {
  const text = (version.coverLetter || '').trim();
  if (!text) throw new Error('Generate or write a cover letter before downloading.');
  const p = version.profile.personal;
  const preset = densityPresets[version.density || 'standard'];
  const font = version.template === 'classic' ? 'Times New Roman' : 'Arial';
  const sizeHalfPt = Math.round(preset.bodySize * 2);
  const marginTwip = Math.round((preset.margin / 72) * 1440);
  const children: Paragraph[] = [];

  if (p.name.trim()) {
    children.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [new TextRun({ text: p.name.trim(), bold: true, size: 36, font })],
      }),
    );
  }
  const contact = [p.email, p.phone, p.location].filter(Boolean).join(' | ');
  if (contact) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        border: { bottom: { color: '000000', size: 6, style: BorderStyle.SINGLE, space: 6 } },
        children: [new TextRun({ text: contact, size: sizeHalfPt - 2, font })],
      }),
    );
  }
  for (const para of text.split('\n')) {
    children.push(
      new Paragraph({
        spacing: { after: para.trim() ? 140 : 80 },
        children: [new TextRun({ text: para, size: sizeHalfPt, font })],
      }),
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: marginTwip, right: marginTwip, bottom: marginTwip, left: marginTwip },
          },
        },
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const base = version.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Cover-Letter';
  triggerDownload(blob, `${base}-Cover-Letter.docx`);
}
