import React, { useEffect, useMemo, useRef, useState } from 'react';
import { findClusterByName, SAJA_CLUSTERS } from '../data/sajaClusters';
import { ChevronDown, Search, Check, Edit3 } from 'lucide-react';

interface ClusterSelectProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
}

export const ClusterSelect: React.FC<ClusterSelectProps> = ({
  value,
  onChange,
  label = 'संकुल का नाम (Cluster)',
  required = true,
}) => {
  const matchedCluster = useMemo(() => findClusterByName(value), [value]);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(
    Boolean(value && !matchedCluster)
  );
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredClusters = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SAJA_CLUSTERS;
    return SAJA_CLUSTERS.filter(
      (c) =>
        c.hi.toLowerCase().includes(q) ||
        c.en.toLowerCase().includes(q) ||
        String(c.id) === q
    );
  }, [query]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input when opening
  useEffect(() => {
    if (isOpen) {
      setHighlightedIndex(0);
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  const handleSelectCluster = (hiName: string) => {
    setIsCustomMode(false);
    onChange(hiName);
    setIsOpen(false);
  };

  const handleSelectOther = () => {
    setIsCustomMode(true);
    if (matchedCluster) {
      onChange('');
    }
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const totalItems = filteredClusters.length + 1; // +1 for "Other"
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex < filteredClusters.length) {
        handleSelectCluster(filteredClusters[highlightedIndex].hi);
      } else {
        handleSelectOther();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const displayLabel = matchedCluster
    ? `${matchedCluster.hi} (${matchedCluster.en})`
    : isCustomMode
      ? value
        ? `अन्य: ${value}`
        : 'अन्य (Other) — नीचे नाम लिखें'
      : value || 'संकुल चुनें (44 संकुल — साजा)';

  return (
    <div ref={containerRef} className="relative space-y-2">
      {label && (
        <label className="block text-sm font-bold text-slate-700">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Dropdown Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-left text-base font-medium text-slate-900 flex items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 cursor-pointer"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={`truncate ${!value && !isCustomMode ? 'text-slate-400' : 'text-slate-900 font-semibold'}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-5 h-5 text-slate-500 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="absolute z-40 mt-1 w-full bg-white rounded-xl border border-slate-300 shadow-2xl overflow-hidden">
          {/* Search Box (Hindi or English) */}
          <div className="p-2.5 bg-slate-50 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="हिंदी या English में संकुल खोजें (जैसे: मोहतरा / Mohtara)..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="mt-1 text-[11px] text-slate-500 flex items-center justify-between px-1">
              <span>विकासखंड साजा के 44 संकुल केंद्र</span>
              <span>{filteredClusters.length} परिणाम</span>
            </div>
          </div>

          {/* Options List */}
          <ul
            role="listbox"
            className="max-h-60 overflow-y-auto divide-y divide-slate-100"
          >
            {filteredClusters.length === 0 ? (
              <li className="px-4 py-3 text-xs text-slate-500 text-center">
                कोई मिलान नहीं मिला — नीचे "अन्य / Other" चुनें
              </li>
            ) : (
              filteredClusters.map((c, idx) => {
                const isSelected = matchedCluster?.id === c.id;
                const isHighlighted = highlightedIndex === idx;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectCluster(c.hi)}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-2 cursor-pointer transition ${
                        isSelected
                          ? 'bg-indigo-50 text-indigo-900 font-bold'
                          : isHighlighted
                            ? 'bg-slate-100 text-slate-900'
                            : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-mono text-slate-400 w-5 shrink-0">
                          {c.id}.
                        </span>
                        <span className="font-bold truncate">{c.hi}</span>
                        <span className="text-xs text-slate-500 truncate">({c.en})</span>
                      </span>
                      {isSelected && <Check className="w-4 h-4 text-indigo-700 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}

            {/* Other / अन्य option always at the bottom */}
            <li className="bg-amber-50/70">
              <button
                type="button"
                onClick={handleSelectOther}
                onMouseEnter={() => setHighlightedIndex(filteredClusters.length)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-left text-sm font-bold text-amber-900 flex items-center gap-2 cursor-pointer transition ${
                  highlightedIndex === filteredClusters.length
                    ? 'bg-amber-100'
                    : 'hover:bg-amber-100/70'
                }`}
              >
                <Edit3 className="w-4 h-4 text-amber-700 shrink-0" />
                <span>अन्य / Other (कस्टम संकुल का नाम लिखें)</span>
              </button>
            </li>
          </ul>
        </div>
      )}

      {/* Custom Cluster Input when "Other / अन्य" is active */}
      {isCustomMode && (
        <div className="pt-1">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="अन्य संकुल का नाम हिंदी या English में लिखें..."
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border-2 border-amber-300 bg-amber-50/40 text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required={required}
          />
        </div>
      )}
    </div>
  );
};
