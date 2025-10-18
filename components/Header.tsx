import React, { useState, useRef, useEffect } from 'react';
import UserIcon from './icons/UserIcon';
import HeartbeatIcon from './icons/HeartbeatIcon';
import { User } from '../types';
import DocumentIcon from './icons/DocumentIcon';
import ChevronDownIcon from './icons/ChevronDownIcon';
import { Language } from '../App';
import { t } from '../utils/translations';
import LanguageSwitcher from './LanguageSwitcher';


interface HeaderProps {
    user: User | null;
    onLogout: () => void;
    onNavigate: (view: 'checker' | 'ehr') => void;
    onOpenProfile: () => void;
    language: Language;
    onLanguageChange: (language: Language) => void;
}

const Header: React.FC<HeaderProps> = ({ user, onLogout, onNavigate, onOpenProfile, language, onLanguageChange }) => {
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    return (
        <header className="bg-slate-800/80 backdrop-blur-md shadow-lg border-b border-slate-700 sticky top-0 z-50">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    <button onClick={() => onNavigate('checker')} className="flex items-center focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500 rounded-lg">
                        <HeartbeatIcon className="h-8 w-8 text-blue-500" />
                        <h1 className="ms-3 text-2xl font-bold text-slate-200">{t('aiDoctorAssistant', language)}</h1>
                    </button>
                    <div className="flex items-center">
                        {user ? (
                             <div className="flex items-center gap-2">
                                <LanguageSwitcher language={language} onLanguageChange={onLanguageChange} />
                                <button
                                    onClick={() => onNavigate('ehr')}
                                    className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500"
                                    aria-label={t('viewEHR', language)}
                                >
                                    <DocumentIcon className="h-6 w-6" />
                                </button>
                                
                                <div className="relative" ref={dropdownRef}>
                                    <button
                                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                        className="flex items-center gap-2 px-4 py-2 rounded-lg text-slate-300 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500"
                                    >
                                        <UserIcon className="h-6 w-6" />
                                        <span className="hidden sm:block font-medium">{user.name}</span>
                                        <ChevronDownIcon className={`h-4 w-4 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                    {isDropdownOpen && (
                                        <div className="absolute end-0 mt-2 w-48 bg-slate-800 border border-slate-700 rounded-md shadow-lg z-10 py-1">
                                            <button
                                                onClick={() => { onOpenProfile(); setIsDropdownOpen(false); }}
                                                className="w-full text-start px-4 py-2 text-sm text-slate-300 hover:bg-slate-700"
                                            >
                                                {t('editProfile', language)}
                                            </button>
                                            <button
                                                onClick={onLogout}
                                                className="w-full text-start px-4 py-2 text-sm text-slate-300 hover:bg-slate-700"
                                            >
                                                {t('logout', language)}
                                            </button>
                                        </div>
                                    )}
                                </div>
                             </div>
                        ) : (
                            <div className="ms-4">
                                <UserIcon className="h-8 w-8 text-slate-400" />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
};

export default Header;