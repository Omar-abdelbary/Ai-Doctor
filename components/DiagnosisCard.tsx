import React from 'react';
import { AnalysisResult } from '../types';
import { TRIAGE_STYLES } from '../constants';

interface DiagnosisCardProps {
  result: AnalysisResult;
}

const ProgressBar: React.FC<{ value: number }> = ({ value }) => {
  const percentage = Math.round(value * 100);
  return (
    <div className="w-full bg-slate-600 rounded-full h-2">
      <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${percentage}%` }}></div>
    </div>
  );
};

const DiagnosisCard: React.FC<DiagnosisCardProps> = ({ result }) => {
  const triageStyle = TRIAGE_STYLES[result.triage];

  return (
    <div className="mt-3 border-t border-slate-600 pt-3 space-y-4">
      <h4 className="font-bold text-md text-slate-200">Preliminary Assessment</h4>
      
      {/* Triage Alert */}
      {/* FIX: Use dark-theme styles for the triage alert, as this component is displayed in a dark UI (VoiceCall modal). */}
      <div className={`p-2 border-s-4 rounded-e-lg ${triageStyle.darkBorder} ${triageStyle.darkBg}`}>
        <p className={`text-xs font-medium ${triageStyle.darkText}`}>Triage: {result.triage}</p>
        <p className={`mt-1 text-xs ${triageStyle.darkText}`}>{result.triageRationale}</p>
      </div>

      {/* Specialty */}
      <div>
        <dt className="text-xs font-medium text-slate-400">Suggested Specialty</dt>
        <dd className="text-sm font-semibold text-slate-200">{result.specialty}</dd>
      </div>

      {/* Probable Conditions */}
      <div>
        <h5 className="text-sm font-semibold text-slate-300 mb-2">Probable Conditions</h5>
        <ul className="space-y-3">
          {result.conditions.map((condition, index) => (
            <li key={index}>
              <div className="flex justify-between items-center mb-1">
                <h6 className="font-medium text-xs text-slate-300">{condition.name}</h6>
                <span className="text-xs font-semibold text-blue-400">{Math.round(condition.probability * 100)}%</span>
              </div>
              <ProgressBar value={condition.probability} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default DiagnosisCard;