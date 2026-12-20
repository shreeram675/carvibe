import { Download, ShieldCheck } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    title: 'Download and extract the ZIP',
    detail: 'Save carvibe-extension.zip and extract it to a permanent folder containing manifest.json.',
  },
  {
    num: '02',
    title: 'Open Chrome Extensions',
    detail: 'Navigate to chrome://extensions in Google Chrome and enable Developer mode in the top-right corner.',
  },
  {
    num: '03',
    title: 'Load unpacked',
    detail: 'Click Load unpacked and select the extracted folder. CarVibe appears immediately in your extensions toolbar.',
  },
  {
    num: '04',
    title: 'Toggle On while audio plays',
    detail: 'Open YouTube, Spotify Web, SoundCloud, or any audio tab, click CarVibe, and switch the toggle to On.',
  },
];

export function InstallAndLimitsSection() {
  return (
    <section id="install" className="py-24 border-t border-white/[0.06]">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left column: Download + Steps */}
          <div className="lg:col-span-7">
            <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.025em] text-[#f4f2ec] leading-[1.15] [text-wrap:balance]">
              Ready to install in Chrome.
            </h2>
            <p className="mt-4 text-[15.5px] leading-[1.65] text-[#9a9da5] max-w-[60ch]">
              The archive bundles the complete Manifest V3 extension, DSP engine, 6 stereo cabin impulse responses, 7 seamless ambience loops, popup UI, and icons. Works completely offline.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <a
                href="/downloads/carvibe-extension.zip"
                download="carvibe-extension.zip"
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#d4a853] hover:bg-[#e4be73] text-[#08090b] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#f4f2ec] focus-visible:outline-offset-2"
              >
                <Download className="w-4 h-4" />
                Download carvibe-extension.zip
              </a>
              <span className="text-xs font-mono text-[#9a9da5] tabular-nums">
                2.95 MB · 27 files · Manifest V3
              </span>
            </div>

            <ol className="mt-12 divide-y divide-white/[0.07] border-t border-b border-white/[0.07]">
              {STEPS.map((s) => (
                <li key={s.num} className="py-5 flex gap-5 items-baseline">
                  <span className="text-xs font-mono text-[#d4a853] tabular-nums shrink-0">
                    {s.num}.
                  </span>
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#f4f2ec]">{s.title}</h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-[#9a9da5]">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Right column: Honest Chrome MV3 Technical Reality */}
          <div className="lg:col-span-5 rounded-xl bg-[#101216] border border-white/[0.07] p-7">
            <div className="flex items-center gap-2.5 text-[#f4f2ec] mb-4">
              <ShieldCheck className="w-5 h-5 text-[#d4a853] shrink-0" />
              <h3 className="text-base font-semibold">Chrome Manifest V3 audio limits</h3>
            </div>
            <p className="text-[13.5px] leading-[1.65] text-[#9a9da5]">
              CarVibe uses Chrome&apos;s official <span className="font-mono text-[#f4f2ec] text-xs">chrome.tabCapture</span> and <span className="font-mono text-[#f4f2ec] text-xs">offscreen</span> document architecture—the most reliable approach supported under Manifest V3 without broad host permissions.
            </p>

            <dl className="mt-6 space-y-5 text-[13.5px]">
              <div className="pt-4 border-t border-white/[0.06]">
                <dt className="font-semibold text-[#f4f2ec]">User gesture required</dt>
                <dd className="mt-1 text-[#9a9da5] leading-relaxed">
                  Chrome does not permit silent background capture across all tabs automatically. Click the toolbar icon once on the active audio tab to engage routing.
                </dd>
              </div>
              <div className="pt-4 border-t border-white/[0.06]">
                <dt className="font-semibold text-[#f4f2ec]">Restricted pages</dt>
                <dd className="mt-1 text-[#9a9da5] leading-relaxed">
                  Browser-internal URLs (<span className="font-mono text-xs text-[#f4f2ec]">chrome://</span>, <span className="font-mono text-xs text-[#f4f2ec]">edge://</span>) and the Chrome Web Store cannot be captured. CarVibe surfaces a concise message when toggled there.
                </dd>
              </div>
              <div className="pt-4 border-t border-white/[0.06]">
                <dt className="font-semibold text-[#f4f2ec]">DRM-protected streams</dt>
                <dd className="mt-1 text-[#9a9da5] leading-relaxed">
                  Some hardware-protected video/audio streams may output silence when captured via tab APIs. YouTube, Spotify Web, SoundCloud, podcasts, and standard HTML5 audio route reliably.
                </dd>
              </div>
              <div className="pt-4 border-t border-white/[0.06]">
                <dt className="font-semibold text-[#f4f2ec]">Minimal permissions</dt>
                <dd className="mt-1 text-[#9a9da5] leading-relaxed">
                  Requests only <span className="font-mono text-xs text-[#f4f2ec]">tabCapture</span>, <span className="font-mono text-xs text-[#f4f2ec]">offscreen</span>, <span className="font-mono text-xs text-[#f4f2ec]">storage</span>, and <span className="font-mono text-xs text-[#f4f2ec]">activeTab</span>. Zero tracking or external servers.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
