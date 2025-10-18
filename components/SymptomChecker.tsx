import React, { useState, useRef, useEffect } from 'react';
import UploadIcon from './icons/UploadIcon';
import StethoscopeIcon from './icons/StethoscopeIcon';
import Spinner from './Spinner';
import MicrophoneIcon from './icons/MicrophoneIcon';
import AlertTriangleIcon from './icons/AlertTriangleIcon';
import GlobeIcon from './icons/GlobeIcon';
import PhoneIcon from './icons/PhoneIcon';
import { t } from '../utils/translations';


// Fix for TypeScript not knowing about the Web Speech API.
// These interfaces provide minimal type definitions for the browser's SpeechRecognition API.
interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

interface SpeechRecognitionAlternative {
  readonly transcript: string;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onend: () => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
}

type Language = 'en-US' | 'ar-SA';

interface SymptomCheckerProps {
  onAnalyze: (symptoms: string, images?: File[], language?: Language) => void;
  isLoading: boolean;
  language: Language;
  onLanguageChange: (language: Language) => void;
  onStartVoiceCall: () => void;
}

const SymptomChecker: React.FC<SymptomCheckerProps> = ({ onAnalyze, isLoading, language, onLanguageChange, onStartVoiceCall }) => {
  const [symptoms, setSymptoms] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const textBeforeRecording = useRef('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  
  const isSpeechSupported = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    if (!isSpeechSupported) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    recognitionRef.current = new SpeechRecognition();
    const recognition = recognitionRef.current;
    
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const sessionTranscript = Array.from(event.results)
        .map(result => result[0].transcript)
        .join('');
      setSymptoms(textBeforeRecording.current + sessionTranscript);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };
    
    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error('Speech recognition error', event.error);
      let friendlyError = 'An unknown speech error occurred.';
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        friendlyError = 'Microphone access denied. Please allow microphone permissions in your browser settings.';
      } else if (event.error === 'no-speech') {
        friendlyError = 'No speech was detected. Please try again.';
      } else if (event.error === 'language-not-supported') {
        friendlyError = 'The selected language is not supported by your browser.';
      }
      setSpeechError(friendlyError);
      setIsRecording(false);
    };

    return () => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }
    }
  }, [isSpeechSupported]);

  const handleToggleRecording = () => {
    if (!recognitionRef.current) return;
    
    setSpeechError(null);

    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      textBeforeRecording.current = symptoms ? symptoms.trim() + ' ' : '';
      recognitionRef.current.lang = language;
      try {
        recognitionRef.current.start();
        setIsRecording(true);
      } catch (e) {
         console.error("Could not start recognition:", e);
         setSpeechError("Could not start voice recognition. Please try again.");
         setIsRecording(false);
      }
    }
  };
  
  const handleLanguageToggle = () => {
    if (isRecording) {
        recognitionRef.current?.stop();
    }
    onLanguageChange(language === 'en-US' ? 'ar-SA' : 'en-US');
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // FIX: Explicitly type `files` as `File[]` to correct a type inference issue with `e.target.files`.
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length) {
        setImages(prevImages => [...prevImages, ...files]);
        const newPreviews = files.map(file => URL.createObjectURL(file));
        setImagePreviews(prevPreviews => [...prevPreviews, ...newPreviews]);
    }
  };
  
  const handleRemoveImage = (indexToRemove: number) => {
    URL.revokeObjectURL(imagePreviews[indexToRemove]);
    setImages(prevImages => prevImages.filter((_, index) => index !== indexToRemove));
    setImagePreviews(prevPreviews => prevPreviews.filter((_, index) => index !== indexToRemove));
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (symptoms.trim() === '') {
      alert('Please describe your symptoms.');
      return;
    }
    onAnalyze(symptoms, images, language);
  };

  return (
    <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-6 sm:p-8 rounded-2xl shadow-lg max-w-4xl mx-auto">
      <div className="text-center mb-6">
        <StethoscopeIcon className="mx-auto h-12 w-12 text-blue-500" />
        <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-100">{t('symptomChecker', language)}</h2>
        <p className="mt-2 text-sm text-slate-400">{t('symptomCheckerDescription', language)}</p>
        <p className="mt-1 text-xs font-semibold text-red-500">{t('notMedicalAdvice', language)}</p>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-6">
          <div>
            <div className="flex justify-between items-center mb-1">
              <label htmlFor="symptoms" className="block text-sm font-medium text-slate-300">
                {t('yourSymptoms', language)}
              </label>
              {isSpeechSupported && (
                 <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleLanguageToggle}
                        className="p-2 rounded-full bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors duration-200"
                        aria-label={t('toggleLanguage', language)}
                        disabled={isLoading}
                    >
                        <GlobeIcon className="h-5 w-5"/>
                    </button>
                    <span className="text-xs font-semibold text-slate-400 w-10 text-center">{language === 'en-US' ? 'EN' : 'AR'}</span>
                    <button
                        type="button"
                        onClick={handleToggleRecording}
                        className={`relative p-2 rounded-full transition-colors duration-200 ${isRecording ? 'bg-red-900/50 text-red-400' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                        aria-label={isRecording ? t('stopRecording', language) : t('startRecording', language)}
                        disabled={isLoading}
                    >
                        <MicrophoneIcon className="h-5 w-5" />
                        {isRecording && <span className="absolute top-0 right-0 h-full w-full rounded-full bg-red-500 pulse-ring"></span>}
                    </button>
                 </div>
              )}
            </div>
            <textarea
              id="symptoms"
              name="symptoms"
              rows={6}
              className="w-full p-3 border rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-150 ease-in-out bg-slate-700 border-slate-600 text-slate-200 placeholder-slate-400"
              placeholder={language === 'ar-SA' ? "مثال: 'لدي سعال مستمر وحمى وضيق في التنفس...' أو انقر على الميكروفون للتحدث." : "e.g., 'I have a persistent cough, fever, and shortness of breath...' or click the mic to speak."}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              disabled={isLoading}
              dir={language === 'ar-SA' ? 'rtl' : 'ltr'}
            ></textarea>
            {speechError && (
              <div className="mt-2 text-sm text-red-400 flex items-center">
                <AlertTriangleIcon className="h-4 w-4 me-2 flex-shrink-0" />
                {speechError}
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              {t('uploadMedicalImagesOptional', language)}
            </label>
            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mb-4">
                {imagePreviews.map((preview, index) => (
                  <div key={preview} className="relative group aspect-square">
                    <img src={preview} alt={`Preview ${index + 1}`} className="h-full w-full object-cover rounded-md" />
                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-md">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleRemoveImage(index); }}
                        className="text-white bg-red-600 hover:bg-red-700 px-3 py-1 rounded-md text-sm"
                        aria-label={`Remove image ${index + 1}`}
                      >
                        {t('remove', language)}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div 
              className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md cursor-pointer transition border-slate-600 hover:border-blue-500"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="space-y-1 text-center">
                <UploadIcon className="mx-auto h-12 w-12 text-slate-500" />
                <div className="flex text-sm text-slate-400">
                  <p className="ps-1">{t('clickToUpload', language)}</p>
                </div>
                <p className="text-xs text-slate-500">{t('addOneOrMoreImages', language)}</p>
              </div>
            </div>
            <input
                ref={fileInputRef}
                id="file-upload"
                name="file-upload"
                type="file"
                className="sr-only"
                onChange={handleImageChange}
                accept="image/png, image/jpeg, image/gif"
                disabled={isLoading}
                multiple
            />
          </div>
        </div>
        <div className="mt-8">
            <div className="border-t border-slate-700 pt-6 space-y-4">
                 <button
                    type="submit"
                    className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500 disabled:bg-blue-300 disabled:cursor-not-allowed transition duration-150 ease-in-out"
                    disabled={isLoading || !symptoms.trim()}
                    >
                    {isLoading ? <Spinner /> : t('analyzeMySymptoms', language)}
                </button>
                <div className="relative flex items-center">
                    <div className="flex-grow border-t border-slate-600"></div>
                    <span className="flex-shrink mx-4 text-sm text-slate-400">{t('or', language)}</span>
                    <div className="flex-grow border-t border-slate-600"></div>
                </div>
                <button
                    type="button"
                    onClick={onStartVoiceCall}
                    className="w-full flex justify-center items-center gap-3 py-3 px-4 border rounded-lg shadow-sm text-lg font-medium transition duration-150 ease-in-out border-slate-600 text-slate-300 bg-slate-700 hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500 disabled:bg-slate-600 disabled:cursor-not-allowed"
                    disabled={isLoading}
                    >
                    <PhoneIcon className="h-6 w-6"/>
                    {t('startVoiceConsultation', language)}
                </button>
            </div>
        </div>
      </form>
    </div>
  );
};

export default SymptomChecker;