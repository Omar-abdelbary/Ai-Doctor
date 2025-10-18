import React, { useState } from 'react';
import { User } from '../types';
import { commonConditions } from '../constants';
import XIcon from './icons/XIcon';
import UserIcon from './icons/UserIcon';
import AlertTriangleIcon from './icons/AlertTriangleIcon';
import { Language } from '../App';
import { t } from '../utils/translations';


interface ProfileModalProps {
    user: User;
    onClose: () => void;
    onSave: (updatedUser: User) => void;
    language: Language;
}

const ProfileModal: React.FC<ProfileModalProps> = ({ user, onClose, onSave, language }) => {
    const [name, setName] = useState(user.name);
    const [age, setAge] = useState(user.age?.toString() || '');
    const [weight, setWeight] = useState(user.weight?.toString() || '');
    const [height, setHeight] = useState(user.height?.toString() || '');
    const [gender, setGender] = useState(user.gender || '');
    const [selectedConditions, setSelectedConditions] = useState<string[]>(user.chronicConditions?.filter(c => commonConditions.includes(c)) || []);
    const [otherCondition, setOtherCondition] = useState(user.chronicConditions?.find(c => !commonConditions.includes(c)) || '');
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!name.trim()) {
            setError(t('errorNameEmpty', language));
            return;
        }

        const allConditions = [...selectedConditions];
        if (otherCondition.trim()) {
            allConditions.push(otherCondition.trim());
        }

        const updatedUser: User = {
            ...user,
            name: name.trim(),
            age: age ? parseInt(age, 10) : undefined,
            weight: weight ? parseInt(weight, 10) : undefined,
            height: height ? parseInt(height, 10) : undefined,
            gender: (gender as User['gender']) || undefined,
            chronicConditions: allConditions.length > 0 ? allConditions : undefined,
        };
        
        onSave(updatedUser);
        setSuccessMessage(t('profileUpdateSuccess', language));
        // Keep modal open for a moment to show success, then close
        setTimeout(() => {
            onClose();
        }, 1500);
    };
    
    const inputStyles = "w-full px-3 py-2 border rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-slate-700 border-slate-600 text-slate-200";
    const checkboxLabelStyles = "flex items-center space-x-2 text-sm text-slate-300 cursor-pointer";
    const checkboxInputStyles = "h-4 w-4 text-blue-600 border-slate-500 rounded focus:ring-blue-500 cursor-pointer bg-slate-700";

    return (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" aria-modal="true" role="dialog">
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
                <div className="flex justify-between items-center p-4 border-b border-slate-700">
                    <div className="flex items-center gap-3">
                        <UserIcon className="h-6 w-6 text-blue-500" />
                        <h2 className="text-xl font-bold text-slate-100">{t('editProfile', language)}</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 rounded-full text-slate-400 hover:bg-slate-700 hover:text-white"
                        aria-label="Close"
                    >
                        <XIcon className="w-6 h-6" />
                    </button>
                </div>
                
                <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
                    {error && (
                        <div className="p-3 text-sm text-red-300 bg-red-900/50 rounded-lg flex items-center" role="alert">
                            <AlertTriangleIcon className="w-5 h-5 me-2 flex-shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}
                     {successMessage && (
                        <div className="p-3 text-sm text-green-300 bg-green-900/50 rounded-lg" role="status">
                           {successMessage}
                        </div>
                    )}
                    <div>
                        <label htmlFor="name-edit" className="block text-sm font-medium text-slate-300">{t('fullName', language)}</label>
                        <input id="name-edit" type="text" value={name} onChange={e => setName(e.target.value)} required className={inputStyles} />
                    </div>
                     <div>
                        <label htmlFor="email-edit" className="block text-sm font-medium text-slate-300">{t('emailAddress', language)}</label>
                        <input id="email-edit" type="email" value={user.email} disabled className={`${inputStyles} bg-slate-600/50 cursor-not-allowed`} />
                    </div>
                     <fieldset>
                        <legend className="block text-sm font-medium text-slate-300 mb-1">{t('basicInfo', language)}</legend>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="age-edit" className="sr-only">{t('age', language)}</label>
                                <input id="age-edit" type="number" value={age} onChange={e => setAge(e.target.value)} placeholder={t('age', language)} className={inputStyles} />
                            </div>
                            <div>
                                <label htmlFor="weight-edit" className="sr-only">{t('weightKg', language)}</label>
                                <input id="weight-edit" type="number" value={weight} onChange={e => setWeight(e.target.value)} placeholder={t('weightKg', language)} className={inputStyles} />
                            </div>
                            <div>
                                <label htmlFor="height-edit" className="sr-only">{t('heightCm', language)}</label>
                                <input id="height-edit" type="number" value={height} onChange={e => setHeight(e.target.value)} placeholder={t('heightCm', language)} className={inputStyles} />
                            </div>
                            <div>
                                <label htmlFor="gender-edit" className="sr-only">{t('gender', language)}</label>
                                <select id="gender-edit" value={gender} onChange={e => setGender(e.target.value)} className={inputStyles}>
                                    <option value="">{t('selectGender', language)}</option>
                                    <option value="Male">{t('male', language)}</option>
                                    <option value="Female">{t('female', language)}</option>
                                    <option value="Other">{t('other', language)}</option>
                                    <option value="Prefer not to say">{t('preferNotToSay', language)}</option>
                                </select>
                            </div>
                        </div>
                    </fieldset>
                    <fieldset>
                        <legend className="block text-sm font-medium text-slate-300 mb-2">{t('chronicConditions', language)}</legend>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                            {commonConditions.map(condition => (
                                <label key={condition} className={checkboxLabelStyles}>
                                    <input type="checkbox" className={checkboxInputStyles} checked={selectedConditions.includes(condition)} onChange={() => setSelectedConditions(prev => prev.includes(condition) ? prev.filter(c => c !== condition) : [...prev, condition])} />
                                    <span>{condition}</span>
                                </label>
                            ))}
                        </div>
                        <div className="mt-3">
                            <label htmlFor="other-condition-edit" className="sr-only">{t('otherConditionPlaceholder', language)}</label>
                            <input id="other-condition-edit" type="text" value={otherCondition} onChange={e => setOtherCondition(e.target.value)} placeholder={`${t('other', language)}...`} className={inputStyles} />
                        </div>
                    </fieldset>
                     <div className="pt-2 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 border border-slate-600 text-sm font-medium rounded-md text-slate-300 bg-slate-700 hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500"
                        >
                            {t('cancel', language)}
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500"
                        >
                            {t('saveChanges', language)}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProfileModal;