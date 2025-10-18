

export interface User {
    name: string;
    email: string;
    age?: number;
    weight?: number; // in kg
    height?: number; // in cm
    gender?: 'Male' | 'Female' | 'Other' | 'Prefer not to say';
    chronicConditions?: string[];
}

export enum TriageLevel {
    Normal = 'Normal',
    Urgent = 'Urgent',
    Emergency = 'Emergency'
}

export interface Condition {
    name: string;
    probability: number;
    rationale: string;
}

export interface AnalysisResult {
    specialty: string;
    confidence: number;
    conditions: Condition[];
    triage: TriageLevel;
    triageRationale: string;
    imageAnalysis?: string;
}

export interface Doctor {
    name: string;
    specialty: string;
    location: string;
    availability: string;
    imageUrl: string;
}

export interface ChatMessage {
    sender: 'user' | 'ai';
    text: string;
    diagnosis?: AnalysisResult;
    // FIX: Add optional `imagePreviews` to store URLs for images uploaded during voice chat.
    imagePreviews?: string[];
}

export interface EHRRecord {
    date: string;
    symptoms: string;
    imagePreviews: string[];
    annotatedImagePreviews: string[];
    result: AnalysisResult;
}