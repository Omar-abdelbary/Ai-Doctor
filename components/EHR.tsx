import React, { useState, useRef } from 'react';
import { User, EHRRecord } from '../types';
import { TRIAGE_STYLES } from '../constants';
import UserIcon from './icons/UserIcon';
import ChevronDownIcon from './icons/ChevronDownIcon';
import DownloadIcon from './icons/DownloadIcon';
import ImageComparator from './ImageComparator';
import { Language } from '../App';
import { t } from '../utils/translations';


declare const html2canvas: any;
declare const jspdf: any;

interface EHRProps {
    user: User;
    history: EHRRecord[];
    language: Language;
}

const ProgressBar: React.FC<{ value: number }> = ({ value }) => {
  const percentage = Math.round(value * 100);
  return (
    <div className="w-full bg-slate-700 rounded-full h-2">
      <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${percentage}%` }}></div>
    </div>
  );
};

const EHR: React.FC<EHRProps> = ({ user, history, language }) => {
    const [openRecordId, setOpenRecordId] = useState<string | null>(history.length > 0 ? history[0].date : null);
    const [isDownloading, setIsDownloading] = useState(false);
    const [forceOpenAll, setForceOpenAll] = useState(false);
    const ehrComponentRef = useRef<HTMLDivElement>(null);

    const toggleRecord = (date: string) => {
        setOpenRecordId(prevId => (prevId === date ? null : date));
    };

    const handleDownloadPDF = async () => {
        const content = ehrComponentRef.current;
        if (!content || history.length === 0) return;
    
        setIsDownloading(true);
        setForceOpenAll(true); // Open all accordions
    
        const backgroundColor = '#0f172a'; // slate-900
    
        const style = document.createElement('style');
        style.id = 'pdf-capture-styles';
        style.innerHTML = `
            /* Ensure light text on dark background for capture */
            .pdf-capture-mode {
                color: #cbd5e1 !important; /* slate-300 */
            }
            .pdf-capture-mode .sticky {
                position: static !important;
                top: auto !important;
            }
            .pdf-capture-mode .download-button-container {
                display: none !important;
            }
            .pdf-capture-mode .consultation-record,
            .pdf-capture-mode .patient-info-card {
                box-shadow: none !important;
                background-color: #1e293b !important; /* Force bg-slate-800 for PDF */
                backdrop-filter: none !important;
            }
            .pdf-capture-mode .patient-info-card {
                margin-bottom: 32px !important;
                border: 1px solid #334155; /* slate-700 */
            }
            .pdf-capture-mode .consultation-history-title {
                padding-bottom: 12px !important;
                margin-bottom: 24px !important;
                border-bottom: 1px solid #334155; /* slate-700 */
            }
            .pdf-capture-mode .consultation-record + .consultation-record {
                margin-top: 32px !important;
            }
            .pdf-capture-mode .consultation-record {
                border: 1px solid #334155 !important; /* slate-700 */
            }
            .pdf-capture-mode .record-details-content {
                padding: 24px !important;
            }
        `;
        document.head.appendChild(style);
        content.classList.add('pdf-capture-mode');
        
        await new Promise(resolve => setTimeout(resolve, 300));
    
        try {
            const canvas = await html2canvas(content, {
                scale: 2,
                useCORS: true,
                backgroundColor: backgroundColor,
            });
    
            const imgData = canvas.toDataURL('image/png');
            const { jsPDF } = jspdf;
            const pdf = new jsPDF({
                orientation: 'p',
                unit: 'mm',
                format: 'a4',
            });
            
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            const canvasWidth = canvas.width;
            const canvasHeight = canvas.height;
            const ratio = canvasWidth / canvasHeight;
            const imgHeight = pdfWidth / ratio;
            let heightLeft = imgHeight;
            let position = 0;
    
            pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
            heightLeft -= pdfHeight;
    
            while (heightLeft > 0) {
                position -= pdfHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
                heightLeft -= pdfHeight;
            }
            
            const pageCount = pdf.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                pdf.setPage(i);
                
                const headerFooterColor = '#94a3b8'; // slate-400
                const lineColor = '#334155'; // slate-700

                pdf.setFontSize(9);
                pdf.setTextColor(headerFooterColor);
                pdf.text(`Electronic Health Record: ${user.name}`, 15, 10);
                pdf.text(`Generated: ${new Date().toLocaleDateString()}`, pdf.internal.pageSize.getWidth() - 15, 10, { align: 'right' });
                pdf.setDrawColor(lineColor);
                pdf.line(15, 12, pdf.internal.pageSize.getWidth() - 15, 12);
    
                pdf.text(`Page ${i} of ${pageCount}`, pdf.internal.pageSize.getWidth() / 2, pdf.internal.pageSize.getHeight() - 10, { align: 'center' });
            }
    
            pdf.save(`EHR-Report-${user.name.replace(/\s/g, '_')}.pdf`);
    
        } catch (error) {
            console.error("Error generating PDF:", error);
            alert("Sorry, there was an error generating the PDF. Please try again.");
        } finally {
            document.head.removeChild(style);
            content.classList.remove('pdf-capture-mode');
            setForceOpenAll(false);
            setIsDownloading(false);
        }
    };

    return (
        <div ref={ehrComponentRef} className="max-w-7xl mx-auto space-y-8">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 download-button-container">
                <div className="text-center sm:text-start">
                    <h2 className="text-3xl font-bold text-slate-100">{t('ehrTitle', language)}</h2>
                    <p className="mt-2 text-md text-slate-400">{t('ehrDescription', language)}</p>
                </div>
                <button
                    onClick={handleDownloadPDF}
                    disabled={isDownloading || history.length === 0}
                    className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors disabled:bg-blue-400 disabled:cursor-not-allowed"
                    title={history.length === 0 ? t('noRecordsToDownload', language) : t('downloadPDF', language)}
                    aria-label="Download EHR as PDF"
                >
                    <DownloadIcon className="w-5 h-5" />
                    {isDownloading ? t('generatingPDF', language) : t('downloadPDF', language)}
                </button>
            </div>

            <div>
                 <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Patient Info */}
                    <div className="lg:col-span-1">
                        <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-6 rounded-2xl shadow-lg sticky top-24 patient-info-card">
                            <div className="flex items-center mb-4">
                                <UserIcon className="h-10 w-10 text-blue-500" />
                                <h3 className="text-2xl font-bold text-slate-200 ms-3">{t('patientInformation', language)}</h3>
                            </div>
                            <dl className="space-y-4">
                                <div>
                                    <dt className="text-sm font-medium text-slate-400">{t('name', language)}</dt>
                                    <dd className="text-md text-slate-200">{user.name}</dd>
                                </div>
                                <div>
                                    <dt className="text-sm font-medium text-slate-400">{t('email', language)}</dt>
                                    <dd className="text-md text-slate-200">{user.email}</dd>
                                </div>

                                <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-slate-700">
                                    {user.age && <div><dt className="text-sm font-medium text-slate-400">{t('age', language)}</dt><dd className="text-md text-slate-200">{user.age}</dd></div>}
                                    {user.gender && <div><dt className="text-sm font-medium text-slate-400">{t('gender', language)}</dt><dd className="text-md text-slate-200">{user.gender}</dd></div>}
                                    {user.height && <div><dt className="text-sm font-medium text-slate-400">{t('height', language)}</dt><dd className="text-md text-slate-200">{user.height} cm</dd></div>}
                                    {user.weight && <div><dt className="text-sm font-medium text-slate-400">{t('weight', language)}</dt><dd className="text-md text-slate-200">{user.weight} kg</dd></div>}
                                </div>

                                {user.chronicConditions && user.chronicConditions.length > 0 && (
                                    <div className="pt-3 border-t border-slate-700">
                                        <dt className="text-sm font-medium text-slate-400">{t('chronicConditions', language)}</dt>
                                        <dd className="mt-1 flex flex-wrap gap-2">
                                            {user.chronicConditions.map((condition, index) => (
                                                <span key={index} className="px-2.5 py-1 bg-blue-900/50 text-blue-300 text-xs font-semibold rounded-full">
                                                    {condition}
                                                </span>
                                            ))}
                                        </dd>
                                    </div>
                                )}
                            </dl>
                        </div>
                    </div>

                    {/* Right Column: Consultation History */}
                    <div className="lg:col-span-2 space-y-4">
                        <h3 className="text-2xl font-bold text-slate-200 consultation-history-title">{t('consultationHistory', language)}</h3>
                        {history.length === 0 ? (
                            <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 p-6 rounded-2xl shadow-lg text-center">
                                <p className="text-slate-400">{t('noConsultationHistory', language)}</p>
                                <p className="text-sm text-slate-500 mt-2">{t('noConsultationHistoryDescription', language)}</p>
                            </div>
                        ) : (
                            history.map((record) => {
                                const isOpen = openRecordId === record.date;
                                const triageStyle = TRIAGE_STYLES[record.result.triage];
                                return (
                                    <div key={record.date} className="bg-slate-800/90 backdrop-blur-sm border border-slate-700 rounded-2xl shadow-lg transition-all duration-300 consultation-record">
                                        <button
                                            onClick={() => toggleRecord(record.date)}
                                            className="w-full flex justify-between items-center text-start p-4 sm:p-5"
                                            aria-expanded={isOpen || forceOpenAll}
                                            aria-controls={`record-details-${record.date}`}
                                        >
                                            <div>
                                                <p className="font-semibold text-lg text-slate-200">{record.result.specialty}</p>
                                                <p className="text-sm text-slate-400">{new Date(record.date).toLocaleDateString(language, { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: 'numeric' })}</p>
                                            </div>
                                            <div className="flex items-center">
                                                <span className={`text-xs font-bold uppercase px-2 py-1 rounded-full ${triageStyle.darkBg} ${triageStyle.darkText}`}>{record.result.triage}</span>
                                                <ChevronDownIcon className={`w-6 h-6 ms-4 text-slate-400 transform transition-transform duration-300 ${isOpen || forceOpenAll ? 'rotate-180' : ''}`} />
                                            </div>
                                        </button>
                                        <div
                                            id={`record-details-${record.date}`}
                                            className={`overflow-hidden transition-all duration-500 ease-in-out ${isOpen || forceOpenAll ? 'max-h-[3000px]' : 'max-h-0'}`}
                                        >
                                            <div className="border-t border-slate-700 p-4 sm:p-5 space-y-5 record-details-content">
                                                <div>
                                                    <h4 className="font-semibold text-slate-300 mb-1">{t('symptomsReported', language)}</h4>
                                                    <p className="text-sm text-slate-400 italic">"{record.symptoms}"</p>
                                                </div>
                                                
                                                <div className={`p-3 border-s-4 ${triageStyle.darkBorder} ${triageStyle.darkBg} rounded-e-md`}>
                                                    <p className={`text-sm font-medium ${triageStyle.darkText}`}>{t('triage', language)}: {record.result.triage}</p>
                                                    <p className={`mt-1 text-sm ${triageStyle.darkText}`}>{record.result.triageRationale}</p>
                                                </div>

                                                <div>
                                                    <h4 className="font-semibold text-slate-300 mb-2">{t('probableConditions', language)}</h4>
                                                    <ul className="space-y-3">
                                                        {record.result.conditions.map((condition) => (
                                                            <li key={condition.name}>
                                                                <div className="flex justify-between items-center mb-1">
                                                                    <h5 className="font-medium text-sm text-slate-300">{condition.name}</h5>
                                                                    <span className="text-xs font-semibold text-blue-500">{Math.round(condition.probability * 100)}%</span>
                                                                </div>
                                                                <ProgressBar value={condition.probability} />
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                                
                                                {(record.imagePreviews.length > 0 || (record.result.imageAnalysis && record.result.imageAnalysis.trim() !== '')) && (
                                                    <div>
                                                        <h4 className="font-semibold text-slate-300 mb-2">{t('imageAnalysis', language)}</h4>
                                                        {record.imagePreviews.length > 0 && (
                                                            <div className="space-y-4">
                                                                {record.imagePreviews.map((preview, index) => (
                                                                    <div key={index} className="space-y-2">
                                                                        {record.annotatedImagePreviews && record.annotatedImagePreviews[index] ? (
                                                                            <div>
                                                                                <ImageComparator
                                                                                    original={preview}
                                                                                    annotated={record.annotatedImagePreviews[index]}
                                                                                    id={`ehr-comparator-${record.date}-${index}`}
                                                                                />
                                                                                <div className="flex justify-between mt-2 text-sm font-medium text-slate-400 px-1">
                                                                                    <span>{t('aiHighlighted', language)}</span>
                                                                                    <span>{t('original', language)}</span>
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                            <div>
                                                                                <img src={preview} alt={`scan ${index + 1}`} className="rounded-lg w-full object-contain aspect-square" />
                                                                                <h5 className="text-center text-sm font-medium text-slate-400 mt-2">{t('original', language)}</h5>
                                                                                 <div className="mt-2 text-center text-xs text-slate-500">
                                                                                    {t('noAnnotationAvailable', language)}
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                        <p className="text-sm text-slate-400 mt-3 whitespace-pre-wrap">{record.result.imageAnalysis || t('noDetailedAnalysis', language)}</p>
                                                    </div>
                                                )}

                                            </div>
                                        </div>
                                    </div>
                                )
                            })
                        )}
                    </div>
                 </div>
            </div>
        </div>
    );
};

export default EHR;