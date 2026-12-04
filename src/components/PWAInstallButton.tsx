import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'light' | 'dark' }> = ({ variant = 'dark' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showFallbackInfo, setShowFallbackInfo] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClasses =
    variant === 'light'
      ? 'inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#092E69] hover:bg-slate-50 transition whitespace-nowrap shrink-0 cursor-pointer';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    } else {
      setShowFallbackInfo(true);
    }
  };

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        {isIOS ? <Smartphone className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
        <span>{isIOS ? 'Add to Home Screen' : 'Install App'}</span>
      </button>

      {(showIOSGuide || showFallbackInfo) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 text-slate-900 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-install-title" className="text-base font-extrabold text-[#092E69]">
                Install ELIS-McCORNIEL CONSULT LTD App
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  setShowFallbackInfo(false);
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close install instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm text-slate-600">
                <li>1. Tap the <strong>Share</strong> icon in your Safari toolbar.</li>
                <li>2. Scroll down and select <strong>Add to Home Screen</strong>.</li>
                <li>3. Confirm by tapping <strong>Add</strong> in the top-right corner.</li>
              </ol>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                Open your browser menu (Chrome, Edge, or Android browser) and select{' '}
                <strong className="font-extrabold text-[#092E69]">
                  Install ELIS-McCORNIEL CONSULT LTD
                </strong>{' '}
                or <strong>Add to Home Screen</strong> to launch the platform as a standalone
                application.
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setShowIOSGuide(false);
                setShowFallbackInfo(false);
              }}
              className="mt-5 w-full rounded-lg bg-[#079D8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#057D6E] transition"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#092E69] px-4 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="h-4 w-4 text-[#F3DB16]" />
      <span>Offline — Live clinical data requires an internet connection.</span>
    </div>
  );
};
