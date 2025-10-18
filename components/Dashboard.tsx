import React, { useState, useEffect } from 'react';
import { AnalysisResult, ChatMessage } from '../types';
import { TRIAGE_STYLES } from '../constants';
import { startChat } from '../services/geminiService';
import Chat from './Chat';
import { Chat as GenAIChat } from '@google/genai';
import ImageComparator from './ImageComparator';
import MapPinIcon from './icons/MapPinIcon';
import { Language } from '../App';
import { t } from '../utils/translations';


interface DashboardProps {
  result: AnalysisResult;
  symptoms: string;
  imagePreviews?: string[] | null;
  annotatedImagePreviews?: string[] | null;
  onReset: () => void;
  language: Language;
}

const ProgressBar: React.FC<{ value: number }> = ({ value }) => {
  const percentage = Math.round(value * 100);
  return (
    <div className="w-full bg-slate-700 rounded-full h-2.5">
      <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: `${percentage}%` }}></div>
    </div>
  );
};


const Dashboard: React.FC<DashboardProps> = ({ result, symptoms, imagePreviews, annotatedImagePreviews, onReset, language }) => {
  const triageStyle = TRIAGE_STYLES[result.triage];

  const [chatInstance, setChatInstance] = useState<GenAIChat | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    const newChat = startChat(symptoms, result);
    setChatInstance(newChat);
    const initialMessage = language === 'ar-SA'
        ? "أهلاً! أنا مستعد للإجابة على أي أسئلة لديك حول تحليلك."
        : "Hello! I'm ready to answer any questions you have about your analysis.";

    setChatMessages([
      { sender: 'ai', text: initialMessage }
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symptoms, result, language]);

  const handleSendMessage = async (message: string) => {
    if (!chatInstance || isChatLoading) return;
    
    const newUserMessage: ChatMessage = { sender: 'user', text: message };
    // Add user message and AI placeholder in one go for a smoother UI update
    setChatMessages(prev => [...prev, newUserMessage, { sender: 'ai', text: '' }]);
    setIsChatLoading(true);
    setChatError(null);

    try {
        const stream = await chatInstance.sendMessageStream({ message });
        
        let fullResponse = '';
        for await (const chunk of stream) {
            fullResponse += chunk.text;
            setChatMessages(prev => {
                // This is safe because we know the placeholder is the last item
                const updatedMessages = prev.slice(0, -1);
                updatedMessages.push({ sender: 'ai', text: fullResponse });
                return updatedMessages;
            });
        }
    } catch (e) {
        console.error("Chat error:", e);
        setChatError(t('chatError', language));
        // On error, remove the AI placeholder but keep the user's message visible.
        setChatMessages(prev => prev.slice(0, -1));
    } finally {
        setIsChatLoading(false);
    }
  };


  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-slate-100">{t('aiHealthAssessment', language)}</h2>
        <p className="mt-2 text-md text-slate-400">{t('preliminaryAnalysisSummary', language)}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Triage Alert */}
          <div className={`p-4 border-s-4 ${triageStyle.darkBorder} ${triageStyle.darkBg} rounded-e-lg`}>
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className={`h-5 w-5 ${triageStyle.darkText}`} xmlns="http://www.w.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.21 3.03-1.742 3.03H4.42c-1.532 0-2.492-1.696-1.742-3.03l5.58-9.92zM10 13a1 1 0 110-2 1 1 0 010 2zm-1.75-5.25a.75.75 0 00-1.5 0v3a.75.75 0 001.5 0v-3z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ms-3">
                <p className={`text-sm font-medium ${triageStyle.darkText}`}>{t('triageLevel', language)}: {result.triage}</p>
                <p className={`mt-1 text-sm ${triageStyle.darkText}`}>{result.triageRationale}</p>
              </div>
            </div>
          </div>

          {/* Probable Conditions */}
          <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-6 rounded-2xl shadow-lg">
            <h3 className="text-xl font-semibold text-slate-200 mb-4">{t('probableConditions', language)}</h3>
            <ul className="divide-y divide-slate-700">
              {result.conditions.map((condition, index) => (
                <li key={index} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex justify-between items-center mb-1">
                    <h4 className="font-medium text-slate-300">{condition.name}</h4>
                    <span className="text-sm font-semibold text-blue-500">{Math.round(condition.probability * 100)}%</span>
                  </div>
                  <ProgressBar value={condition.probability} />
                  <p className="mt-2 text-sm text-slate-400">{condition.rationale}</p>
                </li>
              ))}
            </ul>
          </div>
          
          {/* Find a Specialist */}
          {result.specialty && (
            <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-6 rounded-2xl shadow-lg">
                <h3 className="text-xl font-semibold text-slate-200 mb-4">{t('findASpecialist', language)}</h3>
                <div className="bg-blue-900/50 border border-blue-700 rounded-lg p-4 text-center">
                    <p className="text-md text-slate-200">
                        {t('consultSpecialistIn', language)}
                    </p>
                    <p className="text-2xl font-bold text-blue-500 my-2">{result.specialty}</p>
                    <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(result.specialty + ' near me')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center justify-center gap-2 px-5 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500 transition-colors"
                    >
                        <MapPinIcon className="h-5 w-5" />
                        {t('searchOnGoogleMaps', language)}
                    </a>
                </div>
            </div>
           )}
            
            {/* Chat */}
            <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-6 rounded-2xl shadow-lg">
              <Chat 
                messages={chatMessages}
                isLoading={isChatLoading}
                error={chatError}
                onSendMessage={handleSendMessage}
                language={language}
              />
            </div>
        </div>
        
        {/* Right Column */}
        <div className="space-y-6">
            <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-6 rounded-2xl shadow-lg">
                <h3 className="text-xl font-semibold text-slate-200">{t('summary', language)}</h3>
                <dl className="mt-4 space-y-4">
                    <div className="flex flex-col">
                        <dt className="text-sm font-medium text-slate-400">{t('suggestedSpecialty', language)}</dt>
                        <dd className="mt-1 text-lg font-semibold text-slate-100">{result.specialty}</dd>
                    </div>
                    <div className="flex flex-col">
                        <dt className="text-sm font-medium text-slate-400">{t('confidence', language)}</dt>
                        <dd className="mt-1 text-lg font-semibold text-slate-100">{Math.round(result.confidence * 100)}%</dd>
                    </div>
                </dl>
            </div>
            
            {((imagePreviews && imagePreviews.length > 0) || (result.imageAnalysis && result.imageAnalysis.trim() !== '')) && (
            <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-6 rounded-2xl shadow-lg">
                <h3 className="text-xl font-semibold text-slate-200 mb-4">{t('imageAnalysis', language)}</h3>
                {imagePreviews && imagePreviews.length > 0 ? (
                    <div className="space-y-4">
                        {imagePreviews.map((preview, index) => (
                             <div key={index} className="space-y-2">
                                {annotatedImagePreviews && annotatedImagePreviews[index] ? (
                                    <div>
                                        <ImageComparator
                                            original={preview}
                                            annotated={annotatedImagePreviews[index]}
                                            id={`dashboard-comparator-${index}`}
                                        />
                                        <div className="flex justify-between mt-2 text-sm font-medium text-slate-400 px-1">
                                            <span>{t('aiHighlighted', language)}</span>
                                            <span>{t('original', language)}</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <img src={preview} alt={`Uploaded medical scan ${index + 1}`} className="rounded-lg w-full object-contain max-h-64" />
                                        <h4 className="text-center text-sm font-medium text-slate-400 mt-2">{t('original', language)}</h4>
                                        <div className="mt-2 text-center text-xs text-slate-500">
                                            {result.imageAnalysis && result.imageAnalysis.trim() !== "" ? t('analyzing', language) : t('noAbnormalitiesNoted', language)}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                ) : null}
                <p className="text-sm text-slate-400 mt-4 whitespace-pre-wrap">{result.imageAnalysis || t('noImagesProvided', language)}</p>
            </div>
            )}
        </div>
      </div>
      
      <div className="text-center mt-8">
        <button
          onClick={onReset}
          className="px-6 py-2 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 focus:ring-blue-500"
        >
          {t('startNewAssessment', language)}
        </button>
      </div>
    </div>
  );
};

export default Dashboard;