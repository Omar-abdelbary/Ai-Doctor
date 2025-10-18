import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import SymptomChecker from './components/SymptomChecker';
import Dashboard from './components/Dashboard';
import Auth from './components/Auth';
import EHR from './components/EHR';
import VoiceCall from './components/VoiceCall';
import ProfileModal from './components/ProfileModal';
import { analyzeSymptoms, highlightAbnormalityOnImage } from './services/geminiService';
import { AnalysisResult, User, EHRRecord } from './types';
import AlertTriangleIcon from './components/icons/AlertTriangleIcon';
import { t } from './utils/translations';


type View = 'checker' | 'dashboard' | 'ehr';
export type Language = 'en-US' | 'ar-SA';

// Helper function to save EHR history. It now includes image data.
const saveHistoryToStorage = (history: EHRRecord[], userEmail: string, setError: (message: string | null) => void) => {
    // NOTE: Storing base64 images in localStorage can quickly exceed the browser's quota (typically 5-10MB).
    // The user has requested to save images for a complete record.
    const historyForStorage = history.map(record => ({
        date: record.date,
        symptoms: record.symptoms,
        imagePreviews: record.imagePreviews,
        annotatedImagePreviews: record.annotatedImagePreviews,
        result: record.result,
    }));

    const userEhrKey = `ehr_history_${userEmail}`;
    try {
        localStorage.setItem(userEhrKey, JSON.stringify(historyForStorage));
    } catch (e: any) {
        if (e.name === 'QuotaExceededError') {
            console.error("LocalStorage quota exceeded. Cannot save full EHR history with images.", e);
            // Inform the user that storage is full, mentioning images as a likely cause.
            setError("Could not save the session to your history because the browser's storage is full. This can happen if uploaded images are too large. Please consider clearing old browser data.");
        } else {
            console.error("Failed to save EHR history to localStorage", e);
            setError("An unexpected error occurred while saving your session history.");
        }
    }
};


const filesToDataUrls = (files: File[]): Promise<string[]> => {
    const promises = files.map(file => {
        return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = (error) => reject(error);
            reader.readAsDataURL(file);
        });
    });
    return Promise.all(promises);
};

/**
 * Compresses an image represented by a data URL.
 * @param dataUrl The base64 data URL of the image.
 * @param maxWidth The maximum width/height of the compressed image.
 * @param quality The quality of the output JPEG image (0 to 1).
 * @returns A promise that resolves with the compressed image's data URL.
 */
const compressImage = (dataUrl: string, maxWidth = 1024, quality = 0.7): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.src = dataUrl;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            if (!ctx) {
                // Fallback to original if canvas fails
                console.error("Failed to get canvas context for image compression.");
                return resolve(dataUrl);
            }

            let { width, height } = img;

            // Calculate new dimensions while maintaining aspect ratio
            if (width > height) {
                if (width > maxWidth) {
                    height *= maxWidth / width;
                    width = maxWidth;
                }
            } else {
                if (height > maxWidth) {
                    width *= maxWidth / height;
                    height = maxWidth;
                }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            // Resolve with the compressed JPEG data URL
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = (error) => {
            console.error("Failed to load image for compression, using original.", error);
            // Fallback to original on error to prevent breaking the flow
            resolve(dataUrl);
        };
    });
};

const App: React.FC = () => {
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [view, setView] = useState<View>('checker');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
    const [imagePreviews, setImagePreviews] = useState<string[]>([]);
    const [annotatedImagePreviews, setAnnotatedImagePreviews] = useState<string[]>([]);
    const [currentSymptoms, setCurrentSymptoms] = useState<string>('');
    const [ehrHistory, setEhrHistory] = useState<EHRRecord[]>([]);
    const [language, setLanguage] = useState<Language>('en-US');
    const [isCallViewActive, setIsCallViewActive] = useState(false);
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

    useEffect(() => {
        document.documentElement.lang = language.split('-')[0];
        document.documentElement.dir = language === 'ar-SA' ? 'rtl' : 'ltr';
    }, [language]);

    // Effect to load a user's EHR data when they log in, or clear it when they log out.
    useEffect(() => {
        if (currentUser?.email) {
            const userEhrKey = `ehr_history_${currentUser.email}`;
            const savedHistoryRaw = localStorage.getItem(userEhrKey);
            if (savedHistoryRaw) {
                try {
                    const savedHistory = JSON.parse(savedHistoryRaw);
                    setEhrHistory(savedHistory);
                } catch (e) {
                    console.error("Failed to parse EHR history from localStorage", e);
                    // If data is corrupt, give them a fresh start with an empty record.
                    setEhrHistory([]);
                    localStorage.setItem(userEhrKey, JSON.stringify([]));
                }
            } else {
                // If there's no saved history, ensure the state is empty.
                // This handles new users who have just signed up.
                setEhrHistory([]);
            }
        } else {
            // No user logged in, so clear history from the component's state.
            setEhrHistory([]);
        }
    }, [currentUser]);


    const handleLogin = (credentials: { email: string; pass: string }) => {
        // Attempt to load the user's full profile from localStorage.
        const userProfileKey = `user_profile_${credentials.email}`;
        const savedProfileRaw = localStorage.getItem(userProfileKey);

        let user: User | null = null;
        if (savedProfileRaw) {
            try {
                user = JSON.parse(savedProfileRaw);
            } catch (e) {
                console.error("Failed to parse user profile from localStorage", e);
                // Fallback if data is corrupt
                user = null;
            }
        }
        
        // If no profile is found (e.g., for backward compatibility or corrupt data),
        // create a basic user object without any mock chronic conditions.
        if (!user) {
            const name = credentials.email.split('@')[0];
            const capitalizedName = name.charAt(0).toUpperCase() + name.slice(1);
            user = { name: capitalizedName, email: credentials.email };
        }

        setCurrentUser(user);
        handleReset(); // Resets view to checker
    };

    const handleSignup = (user: User) => {
        // For a new user, store their profile and create an empty history record.
        const userProfileKey = `user_profile_${user.email}`;
        localStorage.setItem(userProfileKey, JSON.stringify(user));
        
        const userEhrKey = `ehr_history_${user.email}`;
        localStorage.setItem(userEhrKey, JSON.stringify([]));
        
        setCurrentUser(user);
        handleReset(); // Resets view to checker
    };

    const handleLogout = () => {
        // Setting user to null will trigger the useEffect to clear the ehrHistory state.
        setCurrentUser(null);
        handleReset();
    };
    
    const handleSaveProfile = (updatedUser: User) => {
        if (!currentUser) return;
        // The email cannot be changed, so we can rely on the old one for the key
        const userProfileKey = `user_profile_${currentUser.email}`;
        localStorage.setItem(userProfileKey, JSON.stringify(updatedUser));
        setCurrentUser(updatedUser);
        setIsProfileModalOpen(false);
    };

    const handleAnalyze = async (symptoms: string, images?: File[], lang?: Language) => {
        if (!currentUser) {
            setError("Cannot perform analysis. User is not logged in.");
            return;
        }
        setIsLoading(true);
        setError(null);
        setAnalysisResult(null);
        setCurrentSymptoms(symptoms);
    
        setImagePreviews([]);
        setAnnotatedImagePreviews([]);
    
        try {
            // 1. Convert images to data URLs for immediate, full-quality display.
            const newImagePreviews = images ? await filesToDataUrls(images) : [];
            setImagePreviews(newImagePreviews);
    
            // 2. Compress these images before adding them to the persistent record.
            const compressedImagePreviews = await Promise.all(
                newImagePreviews.map(dataUrl => compressImage(dataUrl))
            );
    
            const result = await analyzeSymptoms(symptoms, images, lang || language, currentUser);
    
            const recordDate = new Date().toISOString();
            // 3. Create the EHR record using the COMPRESSED images for storage.
            const newRecord: EHRRecord = {
                date: recordDate,
                symptoms: symptoms,
                imagePreviews: compressedImagePreviews,
                annotatedImagePreviews: [], // Initially empty
                result: result
            };
            
            // 4. Save the new record with compressed images to state and localStorage.
            setEhrHistory(prevHistory => {
                const newHistory = [newRecord, ...prevHistory];
                saveHistoryToStorage(newHistory, currentUser.email, setError);
                return newHistory;
            });
    
            // Handle image annotation and persist the compressed results.
            if (images && images.length > 0 && result.imageAnalysis && result.imageAnalysis.trim() !== "") {
                const annotationPromises = images.map(img =>
                    highlightAbnormalityOnImage(img, result.imageAnalysis!, lang || language)
                );
    
                Promise.all(annotationPromises).then(async (annotatedImages) => {
                    const validAnnotations = annotatedImages.filter((img): img is string => img !== null);
                    if (validAnnotations.length > 0) {
                        // Display the full-quality annotated images in the current session.
                        setAnnotatedImagePreviews(validAnnotations);
                        
                        // Compress the annotated images for persistent storage.
                        const compressedAnnotations = await Promise.all(
                            validAnnotations.map(dataUrl => compressImage(dataUrl))
                        );
                        
                        // Update the state record with COMPRESSED annotations and re-save to storage.
                        setEhrHistory(prev => {
                            const newHistory = [...prev];
                            const recordIndex = newHistory.findIndex(r => r.date === recordDate);
                            if (recordIndex !== -1) {
                                newHistory[recordIndex].annotatedImagePreviews = compressedAnnotations;
                                // Re-save the history now that it includes the compressed annotated images.
                                saveHistoryToStorage(newHistory, currentUser.email, setError);
                            }
                            return newHistory;
                        });
                    }
                });
            }
    
            setAnalysisResult(result);
            setView('dashboard');
        } catch (err: any) {
            setError(err.message || 'An unknown error occurred.');
            setView('checker');
            setImagePreviews([]);
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleReset = () => {
        setView('checker');
        setAnalysisResult(null);
        setError(null);
        setCurrentSymptoms('');
        setImagePreviews([]);
        setAnnotatedImagePreviews([]);
    };
    
    const handleNavigate = (newView: 'checker' | 'ehr') => {
        if (newView === 'checker') {
            handleReset();
        } else {
            setView(newView);
        }
    }
    
    const handleStartVoiceCall = () => {
        setIsCallViewActive(true);
    };

    const handleEndVoiceCall = (transcript: string, images: File[]) => {
        setIsCallViewActive(false);
        if (transcript.trim() || images.length > 0) {
            handleAnalyze(transcript, images);
        }
    };


    if (!currentUser) {
        return <Auth onLogin={handleLogin} onSignup={handleSignup} language={language} onLanguageChange={setLanguage} />;
    }

    const renderView = () => {
        switch(view) {
            case 'ehr':
                return <EHR user={currentUser} history={ehrHistory} language={language} />;
            case 'dashboard':
                 if (analysisResult) {
                    return <Dashboard 
                        result={analysisResult} 
                        imagePreviews={imagePreviews} 
                        annotatedImagePreviews={annotatedImagePreviews}
                        onReset={handleReset}
                        symptoms={currentSymptoms}
                        language={language}
                    />
                }
                // Fallback to checker if dashboard is selected without result
                handleReset();
                return <SymptomChecker onAnalyze={handleAnalyze} isLoading={isLoading} language={language} onLanguageChange={setLanguage} onStartVoiceCall={handleStartVoiceCall} />;
            case 'checker':
            default:
                 return (
                    <>
                        {error && (
                            <div className="bg-red-900/50 border-s-4 border-red-700 text-red-300 p-4 rounded-lg relative mb-6 max-w-4xl mx-auto flex items-center" role="alert">
                                <AlertTriangleIcon className="h-6 w-6 me-3"/>
                                <div>
                                    <strong className="font-bold">Error: </strong>
                                    <span className="block sm:inline">{error}</span>
                                </div>
                            </div>
                        )}
                        <SymptomChecker onAnalyze={handleAnalyze} isLoading={isLoading} language={language} onLanguageChange={setLanguage} onStartVoiceCall={handleStartVoiceCall}/>
                    </>
                );
        }
    }

    return (
        <div className="min-h-screen bg-slate-900/95 font-sans text-slate-300">
            <Header user={currentUser} onLogout={handleLogout} onNavigate={handleNavigate} onOpenProfile={() => setIsProfileModalOpen(true)} language={language} onLanguageChange={setLanguage} />
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
                {renderView()}
            </main>
            {isCallViewActive && (
                <VoiceCall 
                    user={currentUser}
                    language={language}
                    onEndCall={handleEndVoiceCall}
                />
            )}
            {isProfileModalOpen && currentUser && (
                <ProfileModal
                    user={currentUser}
                    onClose={() => setIsProfileModalOpen(false)}
                    onSave={handleSaveProfile}
                    language={language}
                />
            )}
            <footer className="text-center py-4 text-xs text-gray-400">
                <p>{t('footerDisclaimer', language)}</p>
                <p>&copy; {t('aiDoctorAssistant', language)}. All rights reserved.</p>
            </footer>
        </div>
    );
};

export default App;