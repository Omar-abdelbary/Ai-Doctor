import React, { useState, useEffect } from 'react';
import { User } from '../types';
import { commonConditions } from '../constants';
import HeartbeatIcon from './icons/HeartbeatIcon';
import MailIcon from './icons/MailIcon';
import KeyIcon from './icons/KeyIcon';
import HashIcon from './icons/HashIcon';
import AlertTriangleIcon from './icons/AlertTriangleIcon';
import { Language } from '../App';
import { t } from '../utils/translations';
import LanguageSwitcher from './LanguageSwitcher';


interface AuthProps {
    onLogin: (credentials: { email: string; pass: string }) => void;
    onSignup: (user: User) => void;
    language: Language;
    onLanguageChange: (language: Language) => void;
}

type AuthView = 'login' | 'signup' | 'forgotPasswordEmail' | 'forgotPasswordCode' | 'forgotPasswordNew';

const Auth: React.FC<AuthProps> = ({ onLogin, onSignup, language, onLanguageChange }) => {
    const [view, setView] = useState<AuthView>('login');
    
    // Form fields
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [age, setAge] = useState('');
    const [weight, setWeight] = useState('');
    const [height, setHeight] = useState('');
    const [gender, setGender] = useState('');
    const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
    const [otherCondition, setOtherCondition] = useState('');
    const [rememberMe, setRememberMe] = useState(false);

    // State management
    const [generatedCode, setGeneratedCode] = useState('');
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');

    useEffect(() => {
        document.body.classList.add('auth-background');
        // Cleanup function to remove the class when the component unmounts
        return () => {
            document.body.classList.remove('auth-background');
        };
    }, []); // Empty dependency array ensures this runs only once on mount and cleanup on unmount

    useEffect(() => {
        const rememberedUser = localStorage.getItem('rememberedUser');
        if (rememberedUser) {
            try {
                const { email: rememberedEmail, password: rememberedPassword } = JSON.parse(rememberedUser);
                if (rememberedEmail && rememberedPassword) {
                    setEmail(rememberedEmail);
                    setPassword(rememberedPassword);
                    setRememberMe(true);
                }
            } catch (e) {
                console.error("Failed to parse remembered user from localStorage", e);
                localStorage.removeItem('rememberedUser');
            }
        }
    }, []);


    const resetFormState = (clearMessages = true) => {
        setName('');
        setEmail('');
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setVerificationCode('');
        setAge('');
        setWeight('');
        setHeight('');
        setGender('');
        setSelectedConditions([]);
        setOtherCondition('');
        setGeneratedCode('');
        if (clearMessages) {
            setError('');
            setInfo('');
        }
    };

    const handleLoginSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!email || !password) {
            setError(t('errorEnterEmailPassword', language));
            return;
        }

        const userProfileKey = `user_profile_${email}`;
        const savedProfileRaw = localStorage.getItem(userProfileKey);

        if (!savedProfileRaw) {
            setError(t('errorInvalidCredentials', language));
            return;
        }
        
        if (rememberMe) {
            localStorage.setItem('rememberedUser', JSON.stringify({ email, password }));
        } else {
            localStorage.removeItem('rememberedUser');
        }
        
        onLogin({ email, pass: password });
    };

    const handleSignupSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name && email && password) {
            const allConditions = [...selectedConditions];
            if (otherCondition.trim()) {
                allConditions.push(otherCondition.trim());
            }

            onSignup({ 
                name, 
                email,
                age: age ? parseInt(age, 10) : undefined,
                weight: weight ? parseInt(weight, 10) : undefined,
                height: height ? parseInt(height, 10) : undefined,
                gender: gender as User['gender'] || undefined,
                chronicConditions: allConditions.length > 0 ? allConditions : undefined,
            });
        }
    };

    const generateCode = () => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let result = '';
        for (let i = 0; i < 6; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    };

    const handleEmailSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!email) {
            setError('Please enter your email address.');
            return;
        }
        const code = generateCode();
        setGeneratedCode(code);
        // Simulate sending email
        setInfo(`For demonstration: A verification code has been sent to ${email}. The code is: ${code}`);
        setView('forgotPasswordCode');
    };

    const handleCodeSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (verificationCode.toUpperCase() === generatedCode.toUpperCase()) {
            setInfo('Verification successful. Please create a new password.');
            setView('forgotPasswordNew');
        } else {
            setError('Invalid verification code. Please try again.');
        }
    };

    const handleNewPasswordSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (newPassword.length < 6) {
             setError('Password must be at least 6 characters long.');
             return;
        }
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        // In a real app, you would now make an API call to update the password.
        setInfo('Your password has been reset successfully. Please log in.');
        setView('login');
        resetFormState(false); // keep the success message
    };

    const toggleView = () => {
        setView(view === 'login' ? 'signup' : 'login');
        resetFormState();
    };
    
    const inputStyles = "w-full ps-10 pe-3 py-2 border rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-slate-700 border-slate-600 text-slate-200";
    const checkboxLabelStyles = "flex items-center space-x-2 text-sm text-slate-300 cursor-pointer";
    const checkboxInputStyles = "h-4 w-4 text-blue-600 border-slate-500 rounded focus:ring-blue-500 cursor-pointer bg-slate-700";
    const iconInputWrapperStyles = "relative flex items-center";
    const iconStyles = "absolute start-3 h-5 w-5 text-slate-400";


    const renderLoginView = () => (
        <>
            <h2 className="text-2xl font-bold text-center text-slate-100 mb-2">{t('welcomeBack', language)}</h2>
            <p className="text-center text-sm text-slate-400 mb-6">{t('loginToContinue', language)}</p>
            <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                    <label htmlFor="email-login" className="sr-only">{t('emailAddress', language)}</label>
                    <div className={iconInputWrapperStyles}>
                        <MailIcon className={iconStyles} />
                        <input id="email-login" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder={t('emailAddress', language)} className={inputStyles} />
                    </div>
                </div>
                <div>
                    <label htmlFor="password-login" className="sr-only">{t('password', language)}</label>
                     <div className={iconInputWrapperStyles}>
                        <KeyIcon className={iconStyles} />
                        <input id="password-login" type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder={t('password', language)} className={inputStyles} />
                    </div>
                </div>
                <div className="flex items-center justify-between">
                    <div className="flex items-center">
                        <input
                            id="remember-me"
                            name="remember-me"
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="h-4 w-4 text-blue-600 border-slate-500 rounded focus:ring-blue-500 bg-slate-700"
                        />
                        <label htmlFor="remember-me" className="ms-2 block text-sm text-slate-400">
                           {t('rememberMe', language)}
                        </label>
                    </div>
                    <div className="text-end">
                        <button type="button" onClick={() => { setView('forgotPasswordEmail'); resetFormState(); }} className="text-sm font-medium text-blue-500 hover:text-blue-400">
                            {t('forgotPassword', language)}
                        </button>
                    </div>
                </div>
                <button type="submit" className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500">
                    {t('logIn', language)}
                </button>
            </form>
            <p className="mt-6 text-center text-sm text-slate-400">
                {t('dontHaveAccount', language)}
                <button onClick={toggleView} className="font-medium text-blue-500 hover:text-blue-400 ms-1">
                    {t('signUp', language)}
                </button>
            </p>
        </>
    );

    const renderSignupView = () => (
         <>
            <h2 className="text-2xl font-bold text-center text-slate-100 mb-6">{t('createYourAccount', language)}</h2>
            <form onSubmit={handleSignupSubmit} className="space-y-4">
                <div>
                    <label htmlFor="name-signup" className="block text-sm font-medium text-slate-300">{t('fullName', language)}</label>
                    <input id="name-signup" type="text" value={name} onChange={e => setName(e.target.value)} required className={"w-full px-3 py-2 border rounded-md shadow-sm " + inputStyles.split(' ').filter(c => !c.startsWith('ps-')).join(' ')} />
                </div>
                <div>
                    <label htmlFor="email-signup" className="block text-sm font-medium text-slate-300">{t('emailAddress', language)}</label>
                    <input id="email-signup" type="email" value={email} onChange={e => setEmail(e.target.value)} required className={"w-full px-3 py-2 border rounded-md shadow-sm " + inputStyles.split(' ').filter(c => !c.startsWith('ps-')).join(' ')} />
                </div>
                <div>
                    <label htmlFor="password-signup" className="block text-sm font-medium text-slate-300">{t('password', language)}</label>
                    <input id="password-signup" type="password" value={password} onChange={e => setPassword(e.target.value)} required className={"w-full px-3 py-2 border rounded-md shadow-sm " + inputStyles.split(' ').filter(c => !c.startsWith('ps-')).join(' ')} />
                </div>
                <fieldset>
                    <legend className="block text-sm font-medium text-slate-300 mb-1">{t('basicInfoOptional', language)}</legend>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="age" className="sr-only">{t('age', language)}</label>
                            <input id="age" type="number" value={age} onChange={e => setAge(e.target.value)} placeholder={t('age', language)} className={"w-full px-3 py-2 border rounded-md shadow-sm " + inputStyles.split(' ').filter(c => !c.startsWith('ps-')).join(' ')} />
                        </div>
                        <div>
                            <label htmlFor="weight" className="sr-only">{t('weightKg', language)}</label>
                            <input id="weight" type="number" value={weight} onChange={e => setWeight(e.target.value)} placeholder={t('weightKg', language)} className={"w-full px-3 py-2 border rounded-md shadow-sm " + inputStyles.split(' ').filter(c => !c.startsWith('ps-')).join(' ')} />
                        </div>
                        <div>
                            <label htmlFor="height" className="sr-only">{t('heightCm', language)}</label>
                            <input id="height" type="number" value={height} onChange={e => setHeight(e.target.value)} placeholder={t('heightCm', language)} className={"w-full px-3 py-2 border rounded-md shadow-sm " + inputStyles.split(' ').filter(c => !c.startsWith('ps-')).join(' ')} />
                        </div>
                        <div>
                            <label htmlFor="gender" className="sr-only">{t('gender', language)}</label>
                            <select id="gender" value={gender} onChange={e => setGender(e.target.value)} className={"w-full px-3 py-2 border rounded-md shadow-sm " + inputStyles.split(' ').filter(c => !c.startsWith('ps-')).join(' ')}>
                                <option value="">{t('gender', language)}</option>
                                <option value="Male">{t('male', language)}</option>
                                <option value="Female">{t('female', language)}</option>
                                <option value="Other">{t('other', language)}</option>
                                <option value="Prefer not to say">{t('preferNotToSay', language)}</option>
                            </select>
                        </div>
                    </div>
                </fieldset>
                <fieldset>
                    <legend className="block text-sm font-medium text-slate-300 mb-2">{t('chronicConditionsOptional', language)}</legend>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        {commonConditions.map(condition => (
                            <label key={condition} className={checkboxLabelStyles}>
                                <input type="checkbox" className={checkboxInputStyles} checked={selectedConditions.includes(condition)} onChange={() => setSelectedConditions(prev => prev.includes(condition) ? prev.filter(c => c !== condition) : [...prev, condition])} />
                                <span>{condition}</span>
                            </label>
                        ))}
                    </div>
                    <div className="mt-3">
                        <label htmlFor="other-condition" className="sr-only">{t('otherConditionPlaceholder', language)}</label>
                        <input id="other-condition" type="text" value={otherCondition} onChange={e => setOtherCondition(e.target.value)} placeholder={`${t('other', language)}...`} className={"w-full px-3 py-2 border rounded-md shadow-sm " + inputStyles.split(' ').filter(c => !c.startsWith('ps-')).join(' ')} />
                    </div>
                </fieldset>
                <button type="submit" className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500">
                    {t('createAccount', language)}
                </button>
            </form>
            <p className="mt-6 text-center text-sm text-slate-400">
                {t('alreadyHaveAccount', language)}
                <button onClick={toggleView} className="font-medium text-blue-500 hover:text-blue-400 ms-1">
                    {t('logIn', language)}
                </button>
            </p>
        </>
    );

    const renderForgotPasswordEmailView = () => (
         <>
            <h2 className="text-2xl font-bold text-center text-slate-100 mb-2">{t('resetPassword', language)}</h2>
            <p className="text-center text-sm text-slate-400 mb-6">{t('resetPasswordEmailPrompt', language)}</p>
            <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div>
                    <label htmlFor="email-forgot" className="sr-only">{t('emailAddress', language)}</label>
                    <div className={iconInputWrapperStyles}>
                        <MailIcon className={iconStyles} />
                        <input id="email-forgot" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder={t('emailAddress', language)} className={inputStyles} />
                    </div>
                </div>
                <button type="submit" className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500">
                    {t('sendCode', language)}
                </button>
            </form>
            <p className="mt-6 text-center text-sm text-slate-400">
                {t('rememberYourPassword', language)}
                <button onClick={() => { setView('login'); resetFormState(); }} className="font-medium text-blue-500 hover:text-blue-400 ms-1">
                    {t('backToLogin', language)}
                </button>
            </p>
        </>
    );

    const renderForgotPasswordCodeView = () => (
        <>
           <h2 className="text-2xl font-bold text-center text-slate-100 mb-2">{t('enterCode', language)}</h2>
           <p className="text-center text-sm text-slate-400 mb-6">{t('enterCodePrompt', language)}</p>
           <form onSubmit={handleCodeSubmit} className="space-y-4">
               <div>
                   <label htmlFor="code" className="sr-only">{t('verificationCodePlaceholder', language)}</label>
                   <div className={iconInputWrapperStyles}>
                        <HashIcon className={iconStyles} />
                        <input id="code" type="text" value={verificationCode} onChange={e => setVerificationCode(e.target.value)} required placeholder={t('verificationCodePlaceholder', language)} className={inputStyles} maxLength={6} />
                   </div>
               </div>
               <button type="submit" className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500">
                   {t('verifyCode', language)}
               </button>
           </form>
           <p className="mt-6 text-center text-sm text-slate-400">
               {t('didntReceiveCode', language)}
               <button onClick={() => { setView('forgotPasswordEmail'); resetFormState(); setEmail(email); setInfo(''); }} className="font-medium text-blue-500 hover:text-blue-400 ms-1">
                   {t('resendCode', language)}
               </button>
           </p>
       </>
   );

    const renderForgotPasswordNewPasswordView = () => (
        <>
           <h2 className="text-2xl font-bold text-center text-slate-100 mb-2">{t('setNewPassword', language)}</h2>
           <p className="text-center text-sm text-slate-400 mb-6">{t('setNewPasswordPrompt', language)}</p>
           <form onSubmit={handleNewPasswordSubmit} className="space-y-4">
                <div>
                    <label htmlFor="new-password" className="sr-only">{t('newPassword', language)}</label>
                    <div className={iconInputWrapperStyles}>
                        <KeyIcon className={iconStyles} />
                        <input id="new-password" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required placeholder={t('newPassword', language)} className={inputStyles} />
                    </div>
                </div>
               <div>
                    <label htmlFor="confirm-password" className="sr-only">{t('confirmNewPassword', language)}</label>
                    <div className={iconInputWrapperStyles}>
                        <KeyIcon className={iconStyles} />
                        <input id="confirm-password" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required placeholder={t('confirmNewPassword', language)} className={inputStyles} />
                    </div>
               </div>
               <button type="submit" className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500">
                   {t('resetPassword', language)}
               </button>
           </form>
       </>
   );

    return (
        <div className="min-h-screen bg-slate-900/90 flex flex-col justify-center items-center p-4 font-sans relative">
             <div className="absolute top-4 end-4">
                <LanguageSwitcher language={language} onLanguageChange={onLanguageChange} />
             </div>
             <div className="max-w-md w-full mx-auto">
                <div className="flex justify-center items-center mb-6">
                    <HeartbeatIcon className="h-10 w-10 text-blue-500" />
                    <h1 className="ms-3 text-3xl font-bold text-slate-200">{t('aiDoctorAssistant', language)}</h1>
                </div>

                <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-8 rounded-2xl shadow-lg">
                    {error && (
                        <div className="mb-4 p-3 text-sm text-red-300 bg-red-900/50 rounded-lg flex items-center" role="alert">
                            <AlertTriangleIcon className="w-5 h-5 me-2 flex-shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}
                     {info && (
                        <div className="mb-4 p-3 text-sm text-blue-300 bg-blue-900/50 rounded-lg" role="status">
                           {info}
                        </div>
                    )}
                    
                    {view === 'login' && renderLoginView()}
                    {view === 'signup' && renderSignupView()}
                    {view === 'forgotPasswordEmail' && renderForgotPasswordEmailView()}
                    {view === 'forgotPasswordCode' && renderForgotPasswordCodeView()}
                    {view === 'forgotPasswordNew' && renderForgotPasswordNewPasswordView()}

                </div>
            </div>
             <footer className="text-center py-4 mt-8 text-xs text-gray-400">
                <p>{t('footerDisclaimer', language)}</p>
                <p>&copy; {t('aiDoctorAssistant', language)}. All rights reserved.</p>
            </footer>
        </div>
    );
};

export default Auth;