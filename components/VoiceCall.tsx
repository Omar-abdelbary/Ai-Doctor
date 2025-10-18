import React, { useState, useEffect, useRef } from 'react';
// FIX: Import TriageLevel to fix type error.
import { User, ChatMessage, AnalysisResult, TriageLevel } from '../types';
import { startVoiceConsultationChat, fileToGenerativePart } from '../services/geminiService';
import { Chat as GenAIChat } from '@google/genai';
import MicrophoneIcon from './icons/MicrophoneIcon';
import PaperclipIcon from './icons/PaperclipIcon';
import UserIcon from './icons/UserIcon';
import StethoscopeIcon from './icons/StethoscopeIcon';
import AlertTriangleIcon from './icons/AlertTriangleIcon';
import DiagnosisCard from './DiagnosisCard';
import SendIcon from './icons/SendIcon';
import SoundWaveIcon from './icons/SoundWaveIcon';
import BrainCircuitIcon from './icons/BrainCircuitIcon';
import CheckCircleIcon from './icons/CheckCircleIcon';
import { t } from '../utils/translations';


// Speech Recognition API types (same as in SymptomChecker)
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

// Add SpeechSynthesisErrorEvent for better error handling
interface SpeechSynthesisErrorEvent extends Event {
    readonly error: string;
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
  onspeechstart: () => void;
  onspeechend: () => void;
}

interface VoiceCallProps {
  user: User | null;
  language: 'en-US' | 'ar-SA';
  onEndCall: (transcript: string, images: File[]) => void;
}

type AIStatus = 'idle' | 'listening' | 'thinking' | 'speaking';

const VoiceCall: React.FC<VoiceCallProps> = ({ user, language, onEndCall }) => {
  const [chat, setChat] = useState<GenAIChat | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [aiStatus, setAiStatus] = useState<AIStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const aiStatusRef = useRef<AIStatus>(aiStatus);
  const speechTimeoutRef = useRef<number | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const isSpeechSupported = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) && typeof window.speechSynthesis !== 'undefined';
  
  useEffect(() => {
    aiStatusRef.current = aiStatus;
  }, [aiStatus]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
  const speak = (text: string) => {
    // Clean up previous attempts
    if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
    if (utteranceRef.current) {
        utteranceRef.current.onend = null;
        utteranceRef.current.onerror = null;
    }
    // Cancel any ongoing speech. This is crucial.
    window.speechSynthesis.cancel();

    if (!text.trim() || !isSpeechSupported) {
        if (aiStatusRef.current === 'speaking') setAiStatus('idle');
        return;
    }
    
    // This is a key fix for some browsers (like Chrome on certain OS) that suspend the audio context.
    // Calling resume() before speak() can "wake it up".
    if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utteranceRef.current = utterance;
    utterance.lang = language;

    // Enhanced voice selection for better quality and pronunciation.
    const voices = window.speechSynthesis.getVoices();
    let selectedVoice: SpeechSynthesisVoice | null = null;

    // Prioritized lists of known high-quality voices for each language.
    const enVoiceNames = ['Google US English', 'Samantha', 'Alex', 'Microsoft Zira Desktop - English (United States)'];
    const arVoiceNames = ['Majed', 'Google Arabic'];

    const priorityVoiceNames = language === 'ar-SA' ? arVoiceNames : enVoiceNames;
    
    // 1. Find by prioritized name
    selectedVoice = voices.find(v => v.lang === language && priorityVoiceNames.includes(v.name)) || null;

    // 2. If not found, find the first non-local voice (often higher quality cloud-based voices)
    if (!selectedVoice) {
      selectedVoice = voices.find(v => v.lang === language && !v.localService) || null;
    }

    // 3. Fallback to the first available voice for the language
    if (!selectedVoice) {
      selectedVoice = voices.find(v => v.lang === language) || null;
    }

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    const resetState = () => {
        if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
        speechTimeoutRef.current = null;
        if (aiStatusRef.current === 'speaking') {
            setAiStatus('idle');
        }
    };

    utterance.onend = () => {
        resetState();
    };

    utterance.onerror = (e) => {
        const errorEvent = e as SpeechSynthesisErrorEvent;
        // The 'interrupted' or 'canceled' error is often not a "real" error,
        // but a result of our app logic (e.g., user starts speaking).
        // We shouldn't log these as errors to avoid cluttering the console.
        if (errorEvent.error !== 'interrupted' && errorEvent.error !== 'canceled') {
          console.error(`Speech synthesis error: ${errorEvent.error}`, e);
          setError(`Audio playback failed: ${errorEvent.error}.`);
        }
        resetState();
    };
    
    // Set status *before* speaking
    setAiStatus('speaking');
    
    // Give the browser a moment to process the cancel() call before starting a new speech.
    setTimeout(() => {
      window.speechSynthesis.speak(utterance);
    }, 100);

    // Failsafe timeout with dynamic duration based on text length.
    // Estimated reading speed: ~15 characters per second (a bit slow to be safe).
    // Minimum timeout of 10 seconds, maximum of 60 seconds.
    const estimatedDurationMs = (text.length / 15) * 1000;
    const timeoutDuration = Math.max(10000, Math.min(60000, estimatedDurationMs + 5000)); // Add 5s buffer

    speechTimeoutRef.current = window.setTimeout(() => {
        console.warn("Speech synthesis timeout detected. Resetting state.");
        // We call resetState directly instead of cancel, because if we've timed out,
        // cancel() might not be working either. This ensures the UI becomes responsive.
        resetState();
    }, timeoutDuration);
  };


  useEffect(() => {
    const chatInstance = startVoiceConsultationChat(user, language);
    setChat(chatInstance);

    const initialGreeting = language === 'ar-SA' ? 'مرحباً! أنا مساعدك الطبي. يرجى وصف الأعراض التي تعاني منها.' : "Hello! I am your medical assistant. Please describe the symptoms you are experiencing.";
    setMessages([{ sender: 'ai', text: initialGreeting }]);

    if (!isSpeechSupported) {
        setError("Your browser does not support the required Speech APIs.");
        return;
    }
    
    window.speechSynthesis.getVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
    
    const initialGreetingTimeout = setTimeout(() => {
      speak(initialGreeting);
    }, 500);

    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    recognitionRef.current = new SpeechRecognitionAPI();
    const recognition = recognitionRef.current;

    recognition.continuous = false;
    recognition.interimResults = true; // Enable interim results for live transcription
    recognition.lang = language;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = Array.from(event.results)
            .map(result => result[0].transcript)
            .join('');
        setTextInput(transcript); // Update the text input field in real-time
    };
    
    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error('Speech recognition error:', event.error);
        setError(`Speech recognition error: ${event.error}.`);
        setAiStatus('idle');
    };
    
    recognition.onend = () => {
        setAiStatus('idle'); 
        // Do not send the message automatically.
        // The final transcript is now in the `textInput` state,
        // allowing the user to review, edit, and send it manually.
    };

    return () => {
        clearTimeout(initialGreetingTimeout);
        if (recognitionRef.current) {
            recognitionRef.current.onresult = null;
            recognitionRef.current.onend = null;
            recognitionRef.current.onerror = null;
            recognitionRef.current.stop();
        }
        window.speechSynthesis.cancel();
    };
  }, [user, language, isSpeechSupported]);
  
  const sendMessageToAi = async (message: string, files?: File[]) => {
      if (!chat) return;

      setAiStatus('thinking');
      setError(null);
      
      const parts: any[] = [{ text: message }];
      if (files && files.length > 0) {
          const imageParts = await Promise.all(files.map(fileToGenerativePart));
          parts.unshift(...imageParts);
      }
      
      setMessages(prev => [...prev, { sender: 'ai', text: '' }]);

      try {
          const stream = await chat.sendMessageStream({ message: parts });
          
          let rawResponse = '';
          let diagnosisJson: AnalysisResult | null = null;
          let streamIsEmpty = true;

          for await (const chunk of stream) {
              streamIsEmpty = false;
              rawResponse += chunk.text;
              
              const startDelimiter = '&&&DIAGNOSIS_START&&&';
              const endDelimiter = '&&&DIAGNOSIS_END&&&';
              let displayText = rawResponse;

              const startIndex = rawResponse.indexOf(startDelimiter);
              if (startIndex !== -1) {
                  displayText = rawResponse.substring(0, startIndex).trim();
                  
                  const endIndex = rawResponse.indexOf(endDelimiter);
                  if (endIndex !== -1) {
                      const jsonStr = rawResponse.substring(startIndex + startDelimiter.length, endIndex);
                      try {
                          if (!diagnosisJson) { 
                              const parsedResult = JSON.parse(jsonStr) as AnalysisResult;
                              const validTriageLevels = Object.values(TriageLevel);
                              if (!validTriageLevels.includes(parsedResult.triage)) {
                                  console.warn(`Received invalid triage level from AI: "${parsedResult.triage}". Defaulting to "Normal".`);
                                  parsedResult.triage = TriageLevel.Normal;
                              }
                              // FIX: Add a defensive check to ensure the 'conditions' array exists, preventing a crash if the AI response is malformed.
                              if (!parsedResult.conditions || !Array.isArray(parsedResult.conditions)) {
                                  parsedResult.conditions = [];
                              }
                              diagnosisJson = parsedResult;
                          }
                      } catch (e) {
                          console.error("Failed to parse diagnosis JSON:", e);
                      }
                  }
              }
              
              setMessages(prev => {
                  const newMessages = [...prev];
                  const lastMessage = newMessages[newMessages.length - 1];
                  lastMessage.text = displayText;
                  if (diagnosisJson) {
                      lastMessage.diagnosis = diagnosisJson;
                  }
                  return newMessages;
              });
          }
          
          let textToSpeak = rawResponse;
          if (diagnosisJson) {
              const startIndex = rawResponse.indexOf('&&&DIAGNOSIS_START&&&');
              if (startIndex !== -1) {
                  textToSpeak = rawResponse.substring(0, startIndex).trim();
              }
          }

          if (streamIsEmpty || !textToSpeak.trim()) {
              throw new Error("AI returned an empty or silent response.");
          }

          speak(textToSpeak);

      } catch (e) {
          console.error("AI chat error:", e);
          const isSilentError = e instanceof Error && e.message.includes("empty or silent");
          const errorMessage = isSilentError
            ? (language === 'ar-SA' ? "لم أفهم ذلك، هل يمكنك إعادة صياغة سؤالك؟" : "I didn't quite catch that, could you please rephrase?")
            : (language === 'ar-SA' ? "عذراً، حدث خطأ ما. يرجى المحاولة مرة أخرى." : "Sorry, an error occurred. Please try again.");

          setMessages(prev => {
              const newMessages = prev.slice(0, -1);
              return [...newMessages, { sender: 'ai', text: errorMessage }];
          });
          setError(errorMessage);
          speak(errorMessage);
          
          if (aiStatusRef.current !== 'speaking') {
            setAiStatus('idle');
          }
      }
  };

  const handleUserMessage = (text: string) => {
    setMessages(prev => [...prev, { sender: 'user', text }]);
    sendMessageToAi(text);
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (textInput.trim() && (aiStatus === 'idle' || aiStatus === 'listening')) {
        if (aiStatus === 'listening') {
            recognitionRef.current?.stop();
        }
        handleUserMessage(textInput.trim());
        setTextInput('');
    }
  };

  const handleToggleRecording = () => {
    if (!recognitionRef.current) return;
    
    if (aiStatus === 'listening') {
        recognitionRef.current.stop();
    } else {
        window.speechSynthesis.cancel();
        setTextInput('');
        try {
            recognitionRef.current.start();
            setAiStatus('listening');
            setError(null);
        } catch (e) {
            console.error("Could not start recognition:", e);
            setError("Could not start voice recognition. Please try again.");
            setAiStatus('idle');
        }
    }
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
        setUploadedFiles(prev => [...prev, ...files]);
        
        const newImagePreviews = files.map(file => URL.createObjectURL(file));

        const userMessageText = language === 'ar-SA'
            ? `لقد رفعت هذه الملفات.`
            : `I've uploaded these file(s).`;
        
        const newUserMessage: ChatMessage = {
            sender: 'user',
            text: userMessageText,
            imagePreviews: newImagePreviews,
        };
        
        setMessages(prev => [...prev, newUserMessage]);
        
        const fileNames = files.map(f => f.name).join(', ');
        const aiPromptText = language === 'ar-SA'
            ? `لقد قمت برفع ${files.length} ملف: ${fileNames}. الرجاء تحليلهم.`
            : `I've uploaded ${files.length} file(s): ${fileNames}. Please analyze them.`;

        sendMessageToAi(aiPromptText, files);
    }
    // Reset file input to allow uploading the same file again
    if(e.target) e.target.value = '';
  };
  
  const handleEndCall = () => {
    const transcript = messages
        .filter(m => m.sender === 'user')
        .map(m => m.text)
        .join('\n');
    
    // Revoke object URLs to prevent memory leaks
    messages.forEach(msg => {
        if (msg.imagePreviews) {
            msg.imagePreviews.forEach(url => URL.revokeObjectURL(url));
        }
    });

    onEndCall(transcript, uploadedFiles);
  };

  const StatusIndicator = () => {
    let icon, text, colorClass;
    switch (aiStatus) {
        case 'listening':
            icon = <MicrophoneIcon className="h-4 w-4" />;
            text = t('statusListening', language);
            colorClass = 'text-blue-400';
            break;
        case 'thinking':
            icon = <BrainCircuitIcon className="h-4 w-4 animate-pulse" />;
            text = t('statusThinking', language);
            colorClass = 'text-purple-400';
            break;
        case 'speaking':
            icon = <SoundWaveIcon className="h-4 w-4" />;
            text = t('statusSpeaking', language);
            colorClass = 'text-green-400';
            break;
        default: // idle
            icon = <CheckCircleIcon className="h-4 w-4" />;
            text = t('statusReady', language);
            colorClass = 'text-slate-400';
    }
    return (
        <div className={`flex-shrink-0 px-4 py-2 border-b border-slate-700 flex justify-center items-center gap-2 text-xs font-medium ${colorClass} transition-colors`}>
            {icon}
            <span>{text}</span>
        </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex flex-col p-2 sm:p-4" aria-modal="true" role="dialog" dir={language === 'ar-SA' ? 'rtl' : 'ltr'}>
      <div className="flex-grow bg-slate-800/90 backdrop-blur-sm border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-w-2xl w-full mx-auto overflow-hidden">
        {/* Header */}
        <div className="flex-shrink-0 p-4 border-b border-slate-700 flex justify-between items-center bg-transparent">
            <h2 className="text-xl font-bold text-slate-200">{t('voiceConsultation', language)}</h2>
            <button
              onClick={handleEndCall}
              className="px-4 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-colors"
            >
              {t('endCall', language)}
            </button>
        </div>
        
        <StatusIndicator />

        {/* Messages */}
        <div className="flex-grow p-4 space-y-6 overflow-y-auto">
          {messages.map((msg, index) => {
            if (msg.diagnosis) {
                return (
                    <div key={index} className="animate-fade-in-up">
                        {msg.text.trim() && (
                             <div className="flex items-end gap-3 justify-start mb-3">
                                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                                    <StethoscopeIcon className="w-5 h-5 text-white" />
                                </div>
                                <div className="bg-slate-700 text-slate-200 rounded-2xl rounded-bs-none p-3 relative speech-bubble-ai">
                                    <p className="text-sm break-words">{msg.text}</p>
                                </div>
                            </div>
                        )}
                        <DiagnosisCard result={msg.diagnosis} />
                    </div>
                );
            }
            return (
                <div key={index} className={`flex items-end gap-3 animate-fade-in-up ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.sender === 'ai' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center self-start">
                        <StethoscopeIcon className="w-5 h-5 text-white" />
                    </div>
                  )}
                  <div className={`max-w-xs md:max-w-md ${msg.sender === 'user' ? 'bg-blue-600 text-white rounded-be-none' : 'bg-slate-700 text-slate-200 rounded-bs-none'} p-3 rounded-2xl relative`}>
                    {msg.imagePreviews && msg.imagePreviews.length > 0 && (
                        <div className={`grid gap-2 mb-2 ${msg.imagePreviews.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                            {msg.imagePreviews.map((src, i) => (
                                <img key={i} src={src} alt={`Uploaded content ${i + 1}`} className="rounded-lg object-cover aspect-square bg-slate-500" />
                            ))}
                        </div>
                    )}
                    {msg.text.trim() && <p className="text-sm break-words">{msg.text}</p>}
                  </div>
                  {msg.sender === 'user' && (
                     <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-600 flex items-center justify-center self-start">
                        <UserIcon className="w-5 h-5 text-slate-300" />
                    </div>
                  )}
                </div>
            )
          })}
          {aiStatus === 'thinking' && (
             <div className="flex items-end gap-3 justify-start animate-fade-in-up">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                    <StethoscopeIcon className="w-5 h-5 text-white" />
                </div>
                 <div className="bg-slate-700 text-slate-200 rounded-2xl rounded-bs-none p-3 relative speech-bubble-ai">
                    <div className="flex items-center space-x-1.5 py-1">
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0s'}}></div>
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                    </div>
                 </div>
             </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        
        {error && (
            <div className="flex-shrink-0 p-3 mx-4 mb-2 text-sm text-red-300 bg-red-900/50 border border-red-700/50 rounded-lg flex items-center">
                <AlertTriangleIcon className="w-5 h-5 me-2 flex-shrink-0" />
                <span>{error}</span>
            </div>
        )}

        {/* Controls */}
        <div className="flex-shrink-0 p-4 border-t border-slate-700 bg-transparent">
            <div className="flex items-center gap-2 sm:gap-4">
                <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={aiStatus !== 'idle' && aiStatus !== 'listening'}
                    className="p-3 rounded-full bg-slate-700 text-slate-200 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex-shrink-0"
                    aria-label={t('uploadFile', language)}
                >
                    <PaperclipIcon className="h-6 w-6" />
                </button>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="sr-only" multiple accept="image/*" />

                <form onSubmit={handleTextSubmit} className="relative flex-grow">
                    <input
                        type="text"
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        placeholder={t('typeYourMessage', language)}
                        className="w-full p-3 pe-12 bg-slate-700 text-slate-200 border border-slate-600 rounded-full shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-150 ease-in-out placeholder-slate-400 disabled:bg-slate-600"
                        disabled={aiStatus !== 'idle' && aiStatus !== 'listening'}
                        aria-label="Chat input"
                    />
                    <button
                        type="submit"
                        disabled={!textInput.trim() || (aiStatus !== 'idle' && aiStatus !== 'listening')}
                        className="absolute end-2 top-1/2 -translate-y-1/2 p-2 rounded-full text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed transition-colors"
                        aria-label={t('sendMessage', language)}
                    >
                        <SendIcon className="w-5 h-5" />
                    </button>
                </form>

                <button
                    onClick={handleToggleRecording}
                    disabled={aiStatus === 'thinking' || aiStatus === 'speaking'}
                    className={`relative p-3 rounded-full text-white transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 ${aiStatus === 'listening' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
                    aria-label={aiStatus === 'listening' ? t('stopRecording', language) : t('startSpeaking', language)}
                >
                    <MicrophoneIcon className="h-6 w-6" />
                    {aiStatus === 'listening' && <span className="absolute top-0 right-0 h-full w-full rounded-full bg-red-500 pulse-ring"></span>}
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default VoiceCall;