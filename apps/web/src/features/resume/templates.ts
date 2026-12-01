export const templates = {
  classic: {
    name: 'ATS Classic',
    description: 'Times style · traditional, centered heading',
    family: 'ResumeSerif',
  },
  modern: {
    name: 'Modern Professional',
    description: 'Arial style · clean, left-aligned layout',
    family: 'ResumeSans',
  },
  developer: {
    name: 'Developer Portfolio',
    description: 'Arial style · compact, project-friendly hierarchy',
    family: 'ResumeSans',
  },
} as const;
export const PDF_MARGIN = 48;
export const PDF_BODY_SIZE = 11;
export const PDF_LINE_HEIGHT = 1.45;
export const densityPresets = {
  compact: { label: 'Compact', margin: 38, bodySize: 10, lineHeight: 1.32, sectionGap: 10 },
  standard: { label: 'Standard', margin: 48, bodySize: 11, lineHeight: 1.45, sectionGap: 15 },
  comfortable: { label: 'Comfortable', margin: 56, bodySize: 11.5, lineHeight: 1.55, sectionGap: 18 },
} as const;
