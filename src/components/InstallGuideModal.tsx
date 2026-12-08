import React from 'react';
import { X, Smartphone, Monitor, Download, Share, MoreVertical } from 'lucide-react';

interface InstallGuideModalProps {
  canDirectInstall: boolean;
  onDirectInstall: () => void;
  onClose: () => void;
}

export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  canDirectInstall,
  onDirectInstall,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-sky-700 text-white flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-lg">ऐप इंस्टॉल करें (Install PWA)</h3>
            <p className="text-xs text-blue-200">
              बिना Play Store / Microsoft Store के सीधे मोबाइल व कंप्यूटर पर चलाएं
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/15 transition cursor-pointer"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {canDirectInstall && (
            <button
              type="button"
              onClick={onDirectInstall}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <Download className="w-5 h-5" />
              एक क्लिक में अभी इंस्टॉल करें
            </button>
          )}

          {/* Android */}
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
            <h4 className="font-extrabold text-emerald-950 text-sm flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-700" />
              Android मोबाइल (Google Chrome)
            </h4>
            <ol className="text-xs text-emerald-900 list-decimal list-inside space-y-1">
              <li>
                Chrome के ऊपर दाईं ओर <strong>तीन बिंदु (<MoreVertical className="w-3.5 h-3.5 inline" />)</strong> मेनू पर टैप करें।
              </li>
              <li>
                <strong>"ऐप इंस्टॉल करें (Install App)"</strong> या <strong>"Add to Home screen"</strong> चुनें।
              </li>
              <li>
                <strong>"इंस्टॉल करें"</strong> दबाएं — ऐप आइकन आपकी होम स्क्रीन पर आ जाएगा और बिना इंटरनेट के भी चलेगा।
              </li>
            </ol>
          </div>

          {/* iPhone / iPad */}
          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-1.5">
            <h4 className="font-extrabold text-sky-950 text-sm flex items-center gap-2">
              <Share className="w-4 h-4 text-sky-700" />
              iPhone / iPad (Safari ब्राउज़र)
            </h4>
            <ol className="text-xs text-sky-900 list-decimal list-inside space-y-1">
              <li>
                Safari में नीचे (या ऊपर) <strong>Share (↑)</strong> बटन पर टैप करें।
              </li>
              <li>
                नीचे स्क्रॉल करके <strong>"Add to Home Screen (होम स्क्रीन पर जोड़ें)"</strong> चुनें।
              </li>
              <li>
                ऊपर दाईं ओर <strong>"Add (जोड़ें)"</strong> पर टैप करें।
              </li>
            </ol>
          </div>

          {/* Windows PC / Laptop */}
          <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 space-y-1.5">
            <h4 className="font-extrabold text-indigo-950 text-sm flex items-center gap-2">
              <Monitor className="w-4 h-4 text-indigo-700" />
              Windows कंप्यूटर / लैपटॉप (Chrome / Edge)
            </h4>
            <ol className="text-xs text-indigo-900 list-decimal list-inside space-y-1">
              <li>
                ब्राउज़र के एड्रेस बार (Address Bar) के दाईं ओर दिखने वाले <strong>Install (⊕ / मॉनिटर)</strong> आइकन पर क्लिक करें।
              </li>
              <li>
                <strong>"Install"</strong> पर क्लिक करें — यह ऐप डेस्कटॉप पर शॉर्टकट बना देगा और पूरी तरह ऑफलाइन काम करेगा।
              </li>
            </ol>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm cursor-pointer"
          >
            समझ गया
          </button>
        </div>
      </div>
    </div>
  );
};
