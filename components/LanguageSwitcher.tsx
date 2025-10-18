import React from 'react';
import GlobeIcon from './icons/GlobeIcon';
import { Language } from '../App';

interface LanguageSwitcherProps {
  language: Language;
  onLanguageChange: (language: Language) => void;
  className?: string;
}

const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ language, onLanguageChange, className }) => {
  const handleToggle = () => {
    onLanguageChange(language === 'en-US' ? 'ar-SA' : 'en-US');
  };

  return (
    <button
      onClick={handleToggle}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 bg-slate-700/50 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500 transition-colors ${className}`}
      aria-label="Toggle language"
    >
      <GlobeIcon className="h-5 w-5" />
      <span className="font-semibold text-sm">{language === 'en-US' ? 'EN' : 'AR'}</span>
    </button>
  );
};

export default LanguageSwitcher;
