import { useMemo, useRef, useState } from 'react';
import { championName } from '../lib/champions';
import { exportDraftJSON, exportDraftText } from '../lib/draft';
import type { SeriesState } from '../lib/draft';
import { buildShareUrl } from '../lib/share';

interface ExportPanelProps {
  series: SeriesState;
}

function fileSafe(text: string): string {
  return text.trim().replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'team';
}

/** Share links longer than this still work but may be truncated by some apps. */
const SHARE_LINK_LONG = 4000;

/** Copies text via the Clipboard API, falling back to a temporary textarea and execCommand. */
async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export default function ExportPanel({ series }: ExportPanelProps) {
  const text = useMemo(() => exportDraftText(series, championName), [series]);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState('');

  const download = () => {
    const blob = new Blob([exportDraftJSON(series)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fearless-draft-${fileSafe(series.teamNames.A)}-vs-${fileSafe(series.teamNames.B)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setMessage('JSON file downloaded.');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Summary copied to the clipboard.');
    } catch {
      const area = areaRef.current;
      if (area) {
        area.select();
        const ok = document.execCommand('copy');
        setMessage(ok ? 'Summary copied to the clipboard.' : 'Copy failed. Select the text and copy it manually.');
      }
    }
  };

  const copyShareLink = async () => {
    const link = buildShareUrl(series);
    const copied = await copyText(link);
    if (!copied) {
      setMessage('Copy failed. Your browser blocked clipboard access.');
    } else if (link.length > SHARE_LINK_LONG) {
      setMessage(`Share link copied, but it is long (${link.length} characters). Some apps may cut it off.`);
    } else {
      setMessage('Share link copied to the clipboard.');
    }
  };

  return (
    <section className="panel" aria-labelledby="export-title">
      <h2 id="export-title">Export</h2>
      <div className="btn-row">
        <button type="button" className="btn" onClick={download}>
          Download JSON
        </button>
        <button type="button" className="btn" onClick={copy}>
          Copy summary
        </button>
        <button type="button" className="btn" onClick={copyShareLink}>
          Copy share link
        </button>
      </div>
      <textarea ref={areaRef} className="export-text" readOnly rows={14} value={text} aria-label="Plain-text draft summary" />
      <p className="muted" role="status">
        {message}
      </p>
    </section>
  );
}
