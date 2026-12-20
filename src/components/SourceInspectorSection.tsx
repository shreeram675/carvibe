import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

import readmeRaw from '../../extension/README.md?raw';
import manifestRaw from '../../extension/manifest.json?raw';
import backgroundRaw from '../../extension/background.js?raw';
import offscreenRaw from '../../extension/offscreen.js?raw';
import engineRaw from '../../extension/dsp/carvibe-engine.js?raw';
import profilesRaw from '../../extension/dsp/profiles.js?raw';
import popupHtmlRaw from '../../extension/popup/popup.html?raw';
import popupJsRaw from '../../extension/popup/popup.js?raw';

const FILES = [
  { id: 'readme', label: 'README.md', content: readmeRaw },
  { id: 'manifest', label: 'manifest.json', content: manifestRaw },
  { id: 'engine', label: 'dsp/carvibe-engine.js', content: engineRaw },
  { id: 'profiles', label: 'dsp/profiles.js', content: profilesRaw },
  { id: 'background', label: 'background.js', content: backgroundRaw },
  { id: 'offscreen', label: 'offscreen.js', content: offscreenRaw },
  { id: 'popupHtml', label: 'popup/popup.html', content: popupHtmlRaw },
  { id: 'popupJs', label: 'popup/popup.js', content: popupJsRaw },
];

export function SourceInspectorSection() {
  const [activeId, setActiveId] = useState('readme');
  const [copied, setCopied] = useState(false);

  const current = FILES.find((f) => f.id === activeId) || FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <section id="source" className="py-24 border-t border-white/[0.06]">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.025em] text-[#f4f2ec] leading-[1.15]">
              Extension source and README.
            </h2>
            <p className="mt-3 text-[15px] text-[#9a9da5]">
              Inspect the exact files packaged inside <span className="font-mono text-xs text-[#f4f2ec]">carvibe-extension.zip</span> before loading it into Chrome.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14161a] hover:bg-[#1c1f26] border border-white/[0.08] text-xs font-medium text-[#f4f2ec] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#d4a853]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy file'}
          </button>
        </div>

        <div className="rounded-xl overflow-hidden bg-[#101216] border border-white/[0.08]">
          {/* Horizontal file tabs */}
          <div className="flex overflow-x-auto border-b border-white/[0.08] bg-[#0c0e12]">
            {FILES.map((file) => {
              const active = file.id === activeId;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => {
                    setActiveId(file.id);
                    setCopied(false);
                  }}
                  className={`px-4 py-3 text-xs font-mono whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                    active
                      ? 'text-[#f4f2ec] border-[#d4a853] bg-[#101216]'
                      : 'text-[#9a9da5] border-transparent hover:text-[#f4f2ec]'
                  }`}
                >
                  {file.label}
                </button>
              );
            })}
          </div>

          <pre className="p-6 text-[12.5px] leading-[1.6] font-mono text-[#e2e1dd] overflow-x-auto max-h-[460px] overflow-y-auto">
            <code>{current.content}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
