import { useState } from 'react';
import {
  applicationStatusSchema,
  densitySchema,
  sectionLabels,
  standardCoverLetter,
  templateSchema,
  type ApplicationStatus,
  type Density,
  type ResumeVersion,
  type Section,
} from '@gyr/shared';
import { Button } from '@/components/ui/button';
import { ResumePreview } from './ResumePreview';
import { useWorkspace } from '@/lib/store';
import { Download, FileText, LoaderCircle, ChevronUp, ChevronDown, Sparkles } from 'lucide-react';
import { densityPresets, templates } from './templates';
export { templates } from './templates';

export function ResumeBuilder({ version }: { version: ResumeVersion }) {
  const save = useWorkspace((s) => s.saveVersion);
  const [tab, setTab] = useState<'design' | 'sections' | 'cover-letter' | 'tracker'>('design');
  const [exporting, setExporting] = useState<'pdf' | 'docx' | 'cl-pdf' | 'cl-docx' | null>(null);
  const [showPageBreak, setShowPageBreak] = useState(true);
  const [error, setError] = useState('');
  const update = (patch: Partial<ResumeVersion>) =>
    save({ ...version, ...patch, updatedAt: new Date().toISOString() });
  function move(s: Section, offset: number) {
    const sections = [...version.sections];
    const i = sections.indexOf(s);
    [sections[i], sections[i + offset]] = [sections[i + offset], sections[i]];
    update({ sections });
  }
  async function exportPDF() {
    setExporting('pdf');
    setError('');
    try {
      const { downloadResume } = await import('./ResumePDF');
      await downloadResume(version);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'The PDF could not be generated. Your resume is still saved. Please retry.',
      );
    } finally {
      setExporting(null);
    }
  }
  async function exportDOCX() {
    setExporting('docx');
    setError('');
    try {
      const { downloadResumeDOCX } = await import('./ResumeDOCX');
      await downloadResumeDOCX(version);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'The DOCX file could not be generated. Your resume is still saved. Please retry.',
      );
    } finally {
      setExporting(null);
    }
  }
  async function exportCoverLetter(kind: 'pdf' | 'docx') {
    setExporting(kind === 'pdf' ? 'cl-pdf' : 'cl-docx');
    setError('');
    try {
      if (kind === 'pdf') {
        const { downloadCoverLetterPDF } = await import('./ResumePDF');
        await downloadCoverLetterPDF(version);
      } else {
        const { downloadCoverLetterDOCX } = await import('./ResumeDOCX');
        await downloadCoverLetterDOCX(version);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'The cover letter could not be exported. Your text is still saved.',
      );
    } finally {
      setExporting(null);
    }
  }
  return (
    <>
      <div className="builder-toolbar card">
        <div className="builder-name">
          <label className="field">
            Resume name
            <input
              value={version.name}
              maxLength={500}
              onChange={(e) => {
                if (e.target.value.trim()) update({ name: e.target.value });
              }}
            />
          </label>
          <span className="caption">Saved on this device</span>
        </div>
        <div className="actions">
          <label className="field">
            Paper size
            <select
              value={version.paper}
              onChange={(e) => update({ paper: e.target.value as ResumeVersion['paper'] })}
            >
              <option>A4</option>
              <option>Letter</option>
            </select>
          </label>
          <Button onClick={exportPDF} disabled={exporting !== null}>
            {exporting === 'pdf' ? <LoaderCircle className="spin" size={18} /> : <Download size={18} />}{' '}
            {exporting === 'pdf' ? 'Preparing PDF…' : 'Download PDF'}
          </Button>
          <Button variant="outline" onClick={exportDOCX} disabled={exporting !== null}>
            {exporting === 'docx' ? <LoaderCircle className="spin" size={18} /> : <FileText size={18} />}{' '}
            {exporting === 'docx' ? 'Preparing DOCX…' : 'Download DOCX'}
          </Button>
        </div>
      </div>
      {error && (
        <div className="notice warning" role="alert">
          {error}
        </div>
      )}
      <div className="builder-layout">
        <aside className="card builder-controls">
          <div className="builder-tabs" aria-label="Template controls">
            <button className={tab === 'design' ? 'active' : ''} onClick={() => setTab('design')}>
              Template
            </button>
            <button
              className={tab === 'sections' ? 'active' : ''}
              onClick={() => setTab('sections')}
            >
              Sections
            </button>
            <button
              className={tab === 'cover-letter' ? 'active' : ''}
              onClick={() => setTab('cover-letter')}
            >
              Cover Letter
            </button>
            <button
              className={tab === 'tracker' ? 'active' : ''}
              onClick={() => setTab('tracker')}
            >
              Tracker
            </button>
          </div>
          {tab === 'design' ? (
            <div className="stack">
              <div>
                <h2>Choose your template</h2>
                <p>Single-column layouts with black text and consistent typography.</p>
              </div>
              {templateSchema.options.map((t) => (
                <button
                  key={t}
                  className={`template-option ${version.template === t ? 'selected' : ''}`}
                  onClick={() => update({ template: t })}
                >
                  <span className={`template-thumb thumb-${t}`}>
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>
                    <strong>{templates[t].name}</strong>
                    <small>{templates[t].description}</small>
                  </span>
                  <span className="radio-dot" />
                </button>
              ))}
              <p className="caption">
                Times-compatible Liberation Serif and Arial-compatible Liberation Sans are bundled
                and embedded in your PDF for consistent typography.
              </p>
              <div className="form-grid">
                <label className="field">
                  Layout density
                  <select
                    value={version.density || 'standard'}
                    onChange={(e) => update({ density: e.target.value as Density })}
                  >
                    {densitySchema.options.map((d) => (
                      <option key={d} value={d}>
                        {densityPresets[d].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="check-row" style={{ alignSelf: 'end', paddingBottom: 8 }}>
                  <input
                    type="checkbox"
                    checked={showPageBreak}
                    onChange={(e) => setShowPageBreak(e.target.checked)}
                  />
                  Show Page 1 guide
                </label>
              </div>
              <div className="form-grid">
                <label className="field">
                  Target role
                  <input
                    maxLength={500}
                    value={version.role}
                    onChange={(e) => update({ role: e.target.value })}
                  />
                </label>
                <label className="field">
                  Target company
                  <input
                    maxLength={500}
                    value={version.company}
                    onChange={(e) => update({ company: e.target.value })}
                  />
                </label>
              </div>
              <div className="notice">
                The download contains only your resume, with selectable text. No site branding,
                browser title, print date, page numbers, or browser URL is added.
              </div>
              <p className="caption">
                Use the paper size requested by the employer. No template guarantees acceptance by
                every ATS.
              </p>
            </div>
          ) : tab === 'sections' ? (
            <div className="stack">
              <h2>Sections and order</h2>
              <p>Show the information relevant to this application.</p>
              {version.sections.map((s, i) => (
                <div className="section-control" key={s}>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={!version.hidden.includes(s)}
                      onChange={() =>
                        update({
                          hidden: version.hidden.includes(s)
                            ? version.hidden.filter((h) => h !== s)
                            : [...version.hidden, s],
                        })
                      }
                    />
                    {sectionLabels[s]}
                  </label>
                  <div className="actions">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${sectionLabels[s]} up`}
                      disabled={i === 0}
                      onClick={() => move(s, -1)}
                    >
                      <ChevronUp size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${sectionLabels[s]} down`}
                      disabled={i === version.sections.length - 1}
                      onClick={() => move(s, 1)}
                    >
                      <ChevronDown size={16} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : tab === 'cover-letter' ? (
            <div className="stack">
              <div>
                <h2>Cover Letter Studio</h2>
                <p>Draft a tailored cover letter offline from your profile and target role.</p>
              </div>
              <div className="actions">
                <Button
                  variant="outline"
                  onClick={() => update({ coverLetter: standardCoverLetter(version) })}
                >
                  <Sparkles size={16} /> Generate offline draft
                </Button>
              </div>
              <label className="field">
                Cover letter text
                <textarea
                  rows={12}
                  maxLength={12000}
                  value={version.coverLetter || ''}
                  placeholder="Click 'Generate offline draft' or write your cover letter here..."
                  onChange={(e) => update({ coverLetter: e.target.value })}
                />
              </label>
              <div className="actions">
                <Button
                  onClick={() => exportCoverLetter('pdf')}
                  disabled={exporting !== null || !(version.coverLetter || '').trim()}
                >
                  <Download size={16} /> Download PDF
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportCoverLetter('docx')}
                  disabled={exporting !== null || !(version.coverLetter || '').trim()}
                >
                  <FileText size={16} /> Download DOCX
                </Button>
              </div>
            </div>
          ) : (
            <div className="stack">
              <div>
                <h2>Application Tracker</h2>
                <p>Track where you applied and keep private interview notes on this device.</p>
              </div>
              <label className="field">
                Status
                <select
                  value={version.status || 'draft'}
                  onChange={(e) => update({ status: e.target.value as ApplicationStatus })}
                >
                  {applicationStatusSchema.options.map((st) => (
                    <option key={st} value={st}>
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Applied date
                <input
                  type="date"
                  value={version.appliedAt || ''}
                  onChange={(e) => update({ appliedAt: e.target.value })}
                />
              </label>
              <label className="field">
                Application notes
                <textarea
                  rows={6}
                  maxLength={4000}
                  value={version.notes || ''}
                  placeholder="Recruiter contact, salary range, interview prep notes..."
                  onChange={(e) => update({ notes: e.target.value })}
                />
              </label>
            </div>
          )}
        </aside>
        <div className="preview-stage">
          <div className="preview-label">
            <span>RESUME PREVIEW</span>
            <span>
              {version.paper} · {templates[version.template].name} ·{' '}
              {densityPresets[version.density || 'standard'].label}
            </span>
          </div>
          <ResumePreview version={version} showPageBreak={showPageBreak} />
          <p className="caption preview-note">
            Content preview. The downloaded PDF applies automatic page breaks; open it to review
            every page before applying.
          </p>
        </div>
      </div>
    </>
  );
}
