import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';
import SendIcon from './icons/SendIcon';
import UserIcon from './icons/UserIcon';
import StethoscopeIcon from './icons/StethoscopeIcon';
import AlertTriangleIcon from './icons/AlertTriangleIcon';
import PillIcon from './icons/PillIcon';
import { Language } from '../App';
import { t } from '../utils/translations';


interface ChatProps {
    messages: ChatMessage[];
    isLoading: boolean;
    error: string | null;
    onSendMessage: (message: string) => void;
    language: Language;
}

const Chat: React.FC<ChatProps> = ({ messages, isLoading, error, onSendMessage, language }) => {
    const [input, setInput] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (input.trim() && !isLoading) {
            onSendMessage(input);
            setInput('');
        }
    };

    const renderMessageContent = (msg: ChatMessage) => {
        const isMedicationSuggestion = msg.text.startsWith('Medication Suggestion:');
        const messageText = isMedicationSuggestion ? msg.text.replace('Medication Suggestion:', '').trim() : msg.text;

        if (isMedicationSuggestion) {
            return (
                <div className="bg-blue-900/50 border border-blue-700 rounded-lg p-3">
                    <div className="flex items-start gap-2">
                        <PillIcon className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-slate-200">
                             <h4 className="font-bold mb-1">{t('medicationSuggestion', language)}</h4>
                             <p className="break-words">{messageText}</p>
                        </div>
                    </div>
                </div>
            );
        }

        return <p className="text-sm break-words">{messageText}</p>;
    };

    return (
        <div>
            <h3 className="text-xl font-semibold text-slate-200 mb-4">{t('askFollowUpQuestions', language)}</h3>
            <div className="h-80 bg-slate-900 rounded-lg p-4 overflow-y-auto flex flex-col space-y-4">
                {messages.map((msg, index) => (
                    <div key={index} className={`flex items-end gap-2 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                        {msg.sender === 'ai' && (
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                               <StethoscopeIcon className="w-5 h-5 text-white" />
                            </div>
                        )}
                        <div className={`max-w-xs md:max-w-md lg:max-w-lg px-4 py-2 rounded-2xl ${msg.sender === 'user' ? 'bg-blue-600 text-white rounded-be-none' : 'bg-slate-700 text-slate-200 rounded-bs-none'}`}>
                           {msg.sender === 'ai' && isLoading && index === messages.length - 1 && !msg.text ? (
                               <div className="flex items-center space-x-1.5 py-1">
                                   <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0s'}}></div>
                                   <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                                   <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                               </div>
                           ) : (
                               renderMessageContent(msg)
                           )}
                        </div>
                         {msg.sender === 'user' && (
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-600 flex items-center justify-center">
                               <UserIcon className="w-5 h-5 text-slate-300" />
                            </div>
                        )}
                    </div>
                ))}
                {error && (
                    <div className="p-3 text-sm text-red-300 bg-red-900/50 rounded-lg flex items-center">
                        <AlertTriangleIcon className="w-5 h-5 me-2 flex-shrink-0" />
                        <span>{error}</span>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
            <form onSubmit={handleSubmit} className="mt-4">
                <div className="relative flex">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={t('askAboutResultsPlaceholder', language)}
                        className="w-full p-3 pe-12 border rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-150 ease-in-out disabled:bg-slate-600 bg-slate-700 border-slate-600 text-slate-200 placeholder-slate-400"
                        disabled={isLoading}
                        aria-label="Chat input"
                    />
                    <button
                        type="submit"
                        disabled={isLoading || !input.trim()}
                        className="absolute end-2 top-1/2 -translate-y-1/2 p-2 rounded-full text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed transition-colors"
                        aria-label="Send message"
                    >
                        <SendIcon className="w-5 h-5" />
                    </button>
                </div>
            </form>
        </div>
    );
};

export default Chat;