import { TriageLevel } from './types';

export const TRIAGE_STYLES: { [key in TriageLevel]: { text: string, bg: string, border: string, darkText: string, darkBg: string, darkBorder: string } } = {
    [TriageLevel.Normal]: {
        text: 'text-green-800',
        bg: 'bg-green-100',
        border: 'border-green-400',
        darkText: 'text-green-300',
        darkBg: 'bg-green-900/50',
        darkBorder: 'border-green-700',
    },
    [TriageLevel.Urgent]: {
        text: 'text-yellow-800',
        bg: 'bg-yellow-100',
        border: 'border-yellow-400',
        darkText: 'text-yellow-300',
        darkBg: 'bg-yellow-900/50',
        darkBorder: 'border-yellow-700',
    },
    [TriageLevel.Emergency]: {
        text: 'text-red-800',
        bg: 'bg-red-100',
        border: 'border-red-400',
        darkText: 'text-red-300',
        darkBg: 'bg-red-900/50',
        darkBorder: 'border-red-700',
    },
};

export const commonConditions = [
    'Hypertension',
    'Diabetes',
    'Heart Disease',
    'Kidney Disease',
    'Asthma',
    'Arthritis',
    'High Cholesterol',
    'Thyroid Disorder',
];