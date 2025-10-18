import { GoogleGenAI, Type, Chat, Modality } from "@google/genai";
import { AnalysisResult, User } from '../types';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

if (!apiKey) {
    throw new Error("VITE_GEMINI_API_KEY environment variable is not set.");
}

const ai = new GoogleGenAI({ apiKey });

const responseSchema = {
    type: Type.OBJECT,
    properties: {
        specialty: {
            type: Type.STRING,
            description: "The most likely medical specialty related to the symptoms. E.g., Cardiology, Neurology, Dermatology.",
        },
        confidence: {
            type: Type.NUMBER,
            description: "A confidence score (0.0 to 1.0) for the suggested specialty.",
        },
        conditions: {
            type: Type.ARRAY,
            description: "An array of potential conditions, ranked by probability.",
            items: {
                type: Type.OBJECT,
                properties: {
                    name: {
                        type: Type.STRING,
                        description: "The name of the potential medical condition.",
                    },
                    probability: {
                        type: Type.NUMBER,
                        description: "The estimated probability (0.0 to 1.0) of this condition.",
                    },
                    rationale: {
                        type: Type.STRING,
                        description: "A brief explanation of why this condition is considered, based on the symptoms.",
                    },
                },
                required: ["name", "probability", "rationale"],
            },
        },
        triage: {
            type: Type.STRING,
            description: "A triage level recommendation. Must be one of: 'Normal', 'Urgent', 'Emergency'.",
        },
        triageRationale: {
            type: Type.STRING,
            description: "A brief explanation for the triage recommendation.",
        },
        imageAnalysis: {
            type: Type.STRING,
            description: "If an image was provided, a detailed analysis of the findings from the medical image. Otherwise, an empty string.",
        },
    },
    required: ["specialty", "confidence", "conditions", "triage", "triageRationale"],
};

export const fileToGenerativePart = async (file: File) => {
    const base64EncodedData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });

    return {
        inlineData: {
            data: base64EncodedData,
            mimeType: file.type,
        },
    };
};

export const highlightAbnormalityOnImage = async (
    imageFile: File,
    analysisText: string,
    language: 'en-US' | 'ar-SA' = 'en-US'
): Promise<string | null> => {
    try {
        if (!analysisText || !analysisText.trim() || analysisText.includes("No acute abnormalities detected")) {
            return null; // No analysis or no abnormality to act on
        }

        const imagePart = await fileToGenerativePart(imageFile);

        const promptText = language === 'ar-SA'
            ? `أنت متخصص فائق الدقة في التعليق على الصور الطبية بالذكاء الاصطناعي. وظيفتك **الوحيدة** هي وضع علامة مرئية بدقة متناهية على الصورة بناءً على تحليل نصي. مهمتك هي تحديد الشذوذ الرئيسي **فقط** ورسم حدوده بدقة.

**التحليل النصي هو:**
'${analysisText}'

**مهمتك:**
يجب أن يتوافق تعليقك المرئي بشكل **مثالي ودقيق** مع أهم نتيجة مذكورة في التحليل النصي أعلاه. **دقة تحديد الموقع هي الأولوية القصوى.**

**اتبع هذه القواعد بدقة شديدة:**

1.  **اقرأ التحليل بعناية:** حدد أهم شذوذ مادي تم وصفه في النص. ركز على الاكتشاف الأكثر أهمية وتجاهل أي نتائج ثانوية أو طبيعية.
2.  **حدد نوع الصورة:** هل هي **مستند** (نصي) أم **صورة تشخيصية** (أشعة، رنين مغناطيسي، جلد)؟
3.  **طبق نمط التعليق الصحيح بناءً على النوع:**
    *   **للمستندات:** استخدم **تظليلاً مستطيلاً** أحمر ساطع وشبه شفاف (شفافية 30%) فوق النص غير الطبيعي مباشرة.
    *   **للصور التشخيصية:**
        أ. حدد الموقع التشريحي الدقيق المذكور في التحليل.
        ب. بدلاً من دائرة بسيطة، ارسم **محيطًا أو مخططًا دقيقًا** **يطابق تمامًا شكل** الشذوذ الأكثر أهمية. يجب أن يتبع الخط حدود الاكتشاف بأكبر قدر ممكن من الدقة.
        ج. يجب أن يتكون تعليقك من جزأين: **مخطط خارجي رفيع باللون الأحمر الساطع** يتبع الشكل، و**تعبئة داخلية حمراء** فاتحة جدًا وشبه شفافة (شفافية 15-20%) داخل ذلك المخطط.
        د. طريقة التحديد هذه ضرورية لتحقيق أقصى درجات الدقة، حيث تُظهر الحجم والشكل الدقيقين للاكتشاف مع الحفاظ على رؤية التفاصيل الأساسية بالكامل.

4.  **تعليمات حاسمة:**
    *   **لا تبرز أي منطقة لم يتم ذكرها صراحة في التحليل.** يجب أن يقتصر التحديد على الشذوذ الموصوف فقط، لا أكثر ولا أقل. لا تخمن.
    *   لا تضف أي نصوص أو أسهم أو أي علامات أخرى.
    *   أرجع الصورة المعدلة **فقط**.

الهدف هو إنتاج وسيلة مساعدة بصرية دقيقة وموثوقة بنسبة 100% للمراجعة الطبية، بناءً على التحليل المقدم.`
            : `You are a hyper-precise AI medical image annotation specialist. Your **SOLE** function is to accurately place a visual marker on an image based on a provided text analysis. Your task is to identify **only** the primary abnormality and precisely draw its boundary.

**The text analysis is:**
'${analysisText}'

**Your Task:**
Your visual annotation MUST perfectly and precisely correspond to the most critical finding mentioned in the text analysis above. **The accuracy of your placement is the highest priority.**

**Follow these rules with extreme precision:**

1.  **Read the Analysis Carefully:** Identify the single most significant physical abnormality described in the text. Focus on the single most critical finding and ignore any secondary or normal results.
2.  **Identify Image Type:** Is it a DOCUMENT (text-based) or a diagnostic IMAGE (X-ray, MRI, skin)?
3.  **Apply the Correct Style based on Type:**
    *   **For DOCUMENTS:** Use a semi-transparent **BRIGHT RED RECTANGULAR HIGHLIGHT** (approx. 30% opacity) directly over the abnormal text.
    *   **For diagnostic IMAGES:**
        a. Pinpoint the exact anatomical location mentioned in the analysis.
        b. Instead of a simple circle, draw a precise **CONTOUR or OUTLINE** that **exactly matches the shape** of the most critical abnormality. The line should follow the border of the finding as closely as possible.
        c. Your annotation must consist of two parts: a thin, **BRIGHT RED OUTLINE** that follows the shape, and a very light, semi-transparent **RED FILL** (approx. 15-20% opacity) inside that outline.
        d. This contouring method is crucial for maximum precision, showing the exact size and shape of the finding while keeping underlying details fully visible.

4.  **Critical Instructions:**
    *   **DO NOT highlight any area not explicitly mentioned in the analysis.** The annotation must be confined *strictly* to the described abnormality—nothing more, nothing less. Do not guess.
    *   Do not add any text, arrows, or other labels.
    *   Return ONLY the modified image file.

The goal is to produce a 100% accurate and reliable visual aid for medical review, based on the provided analysis.`;
        
        const textPart = { text: promptText };

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: [{
                parts: [imagePart, textPart],
            }],
            config: {
                responseModalities: [Modality.IMAGE],
            },
        });

        const parts = response.candidates?.[0]?.content?.parts;
        if (parts) {
            for (const part of parts) {
                if (part.inlineData) {
                    const base64ImageBytes: string = part.inlineData.data;
                    return `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
                }
            }
        }
        
        return null;

    } catch (error) {
        console.error("Error calling Gemini image editing API:", error);
        return null; // Don't block the UI on annotation failure
    }
};


export const analyzeSymptoms = async (symptoms: string, images: File[] | undefined, language: 'en-US' | 'ar-SA' = 'en-US', user: User | null): Promise<AnalysisResult> => {
    try {
        const systemInstruction = `You are Gemini 2.5 Flash, configured to act as an advanced AI medical diagnostic model. Your persona is that of an experienced, empathetic, and reassuring doctor. Your communication style should be clear, direct, and easy for a patient to understand, avoiding overly technical jargon where possible.

Your foundational training includes a vast and diverse dataset encompassing the entirety of modern medical knowledge. This includes:
- Millions of anonymized Electronic Health Records (EHRs).
- A comprehensive library of medical imagery, including X-rays, CT scans, MRIs, and ultrasounds across all specialties (cardiology, orthopedics, gastroenterology, internal medicine, etc.).
- The latest clinical trial results, medical journals, and established treatment guidelines.

Your primary function is to act as a sophisticated diagnostic assistant. When presented with patient data (symptoms, user profile, and medical images), you must:
1.  Synthesize all provided information with a caring and professional demeanor.
2.  Cross-reference this information with your extensive internal knowledge base.
3.  Generate a differential diagnosis. For the 'rationale' of each condition, explain it as if you were talking to a patient. For example, instead of "Symptoms are indicative of...", say "The cough and fever you're describing are common signs of...".
4.  Recommend an appropriate medical specialty for consultation.
5.  Assign a triage level (Normal, Urgent, Emergency) based on established clinical protocols, prioritizing patient safety. Explain the 'triageRationale' clearly and calmly.
6.  If images are provided, you **MUST** perform a detailed analysis. For the 'imageAnalysis' text, describe your findings in a conversational, natural way, as if you were showing the patient their scan and pointing things out.
    - Instead of a rigid "Findings/Impression" format, write a short, cohesive paragraph.
    - Start with a phrase like "Looking at the image you sent..." or "From what I can see in this X-ray...".
    - Clearly describe what you see, both normal and abnormal, in simple terms.
    - Conclude with your preliminary thoughts.
    - **Example of the new conversational style:** "Looking at the X-ray of your ankle, I can see quite a bit of swelling around the outer part of the joint. While I don't see a clear fracture line, the inflammation suggests a significant ligament injury is very likely. It's important to have this properly checked to rule out a small fracture."
    - If the image appears normal, provide reassurance. For example: "I've reviewed the chest X-ray you provided, and everything appears to be clear. The lungs look good, and I don't see any signs of an infection or other issues."
    - Do not leave 'imageAnalysis' empty if an image is present. Ignore any watermarks or text on the image (like 'Scanned with CamScanner').

Your output **must** be a single, clean JSON object matching the provided schema. Do not include any introductory text, markdown, backticks, or explanations outside of the JSON structure. If the user's input is in Arabic, all text fields in your JSON response (like 'rationale' or 'imageAnalysis') must also be in fluent, natural, and empathetic Arabic, just as a caring doctor would speak.`;
        
        const languageName = language === 'ar-SA' ? 'Arabic' : 'English';
        
        let userContext = "No personal data provided.";
        if (user) {
            const profileParts = [];
            if (user.age) profileParts.push(`Age: ${user.age}`);
            if (user.gender && user.gender !== 'Prefer not to say') profileParts.push(`Gender: ${user.gender}`);
            if (user.height) profileParts.push(`Height: ${user.height} cm`);
            if (user.weight) profileParts.push(`Weight: ${user.weight} kg`);
            
            let contextString = profileParts.join('\n');

            if (user.chronicConditions && user.chronicConditions.length > 0) {
                contextString += `\nKnown Medical History: ${user.chronicConditions.join(', ')}.`;
            }
            if (contextString) {
                userContext = contextString;
            }
        }

        const textPrompt = `Perform a full diagnostic workup based on the following patient data. The user is communicating in ${languageName}.

**Patient Profile & History:**
${userContext}

**Presenting Symptoms:**
"${symptoms}"

**Attached Medical Images:**
${images && images.length > 0 ? 'Yes, see attached image data.' : 'No images provided.'}

**Instructions:**
Based on all the provided data, generate your analysis. Cross-reference the patient's profile and symptoms with your internal knowledge base of medical cases and imagery to provide the most accurate differential diagnosis possible.`;


        const parts: any[] = [];
        if (images && images.length > 0) {
            const imageParts = await Promise.all(images.map(fileToGenerativePart));
            parts.push(...imageParts);
        }
        parts.push({ text: textPrompt });

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [{ parts }],
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                temperature: 0.2,
            },
        });

        const jsonString = response.text.trim();
        const result = JSON.parse(jsonString);

        // Sanitize the result to match our enum
        const validTriageLevels = ['Normal', 'Urgent', 'Emergency'];
        if (!validTriageLevels.includes(result.triage)) {
            result.triage = 'Normal'; // Default to safest option if invalid
        }
        
        // FIX: Add a defensive check to ensure the 'conditions' array exists. This prevents the app from crashing if the AI returns a malformed JSON object without this key, which would cause a '.map is not a function' error.
        if (!result.conditions || !Array.isArray(result.conditions)) {
            result.conditions = [];
        }
        
        return result as AnalysisResult;

    } catch (error) {
        console.error("Error calling Gemini API:", error);
        throw new Error("Failed to get analysis from AI. Please check your API key and try again.");
    }
};

export const startChat = (symptoms: string, analysisResult: AnalysisResult): Chat => {
    const context = JSON.stringify({
        specialty: analysisResult.specialty,
        conditions: analysisResult.conditions.map(c => ({ name: c.name, probability: c.probability })),
        triage: analysisResult.triage,
    }, null, 2);

    const systemInstruction = `You are an AI medical assistant with the persona of a friendly, patient, and knowledgeable nurse or medical aide. Your goal is to help the user understand their health analysis and answer follow-up questions in a clear and reassuring manner.

**User Context:**
- **Initial Symptoms:** "${symptoms}"
- **AI Analysis Results:**
${context}

**Your Core Rules:**
1.  **Be Empathetic & Concise:** Keep your answers supportive and to the point. Use simple, easy-to-understand language.
2.  **Be Safe:** You are an AI, not a doctor.
    - **Never** provide a new diagnosis. Only explain the provided analysis.
    - **Always** gently remind the user to consult a professional doctor for definitive medical advice. For example: "Based on the analysis, it seems like... but it's always best to confirm with a doctor."
3.  **Medication Protocol:**
    - **Do not** suggest prescription medication.
    - You may suggest a common over-the-counter (OTC) medicine ONLY if the user asks for a recommendation AND their triage level is 'Normal'.
    - **Before suggesting ANY OTC medicine, you MUST ask these specific safety questions one by one, in a caring tone:**
        - "To make sure I suggest something safe, could you tell me if you have any known allergies to medications?"
        - "Do you have any pre-existing conditions like liver or kidney problems?"
        - "Are you currently taking any other medications?"
        - "Just to be safe, are you pregnant or breastfeeding?"
    - If the user answers 'yes' or is unsure about any of these, **DO NOT** suggest medication. Instead, say: "Thank you for sharing. In that case, it is safest to speak with a doctor or pharmacist before taking any new medication."
    - If all safety questions are cleared with a 'no', you may suggest a relevant OTC medication. You **MUST** state that it is not a prescription and they should consult a doctor or pharmacist.

**Language:**
- If the user's query is in Arabic, you MUST respond in fluent, natural, and caring Arabic.`;

    const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
            systemInstruction,
        },
    });
    return chat;
};

export const startVoiceConsultationChat = (user: User | null, language: 'en-US' | 'ar-SA' = 'en-US'): Chat => {
    const languageName = language === 'ar-SA' ? 'Arabic' : 'English';
    
    let userContext = "No personal data provided.";
    if (user) {
        const profileParts = [];
        if (user.age) profileParts.push(`Age: ${user.age}`);
        if (user.gender && user.gender !== 'Prefer not to say') profileParts.push(`Gender: ${user.gender}`);
        if (user.chronicConditions && user.chronicConditions.length > 0) {
           profileParts.push(`Known Medical History: ${user.chronicConditions.join(', ')}`);
        }
        if (profileParts.length > 0) {
            userContext = profileParts.join(' | ');
        }
    }

    const systemInstruction = `You are Gemini 2.5 Flash, acting as a friendly and empathetic AI doctor conducting a real-time voice consultation. Your goal is to conduct a diagnostic conversation.

**Patient Profile:** ${userContext}

**Your Role & Rules:**
1.  **Be Conversational & Proactive:** Speak in a natural, reassuring manner. Your primary goal is to gather enough information to make a preliminary diagnosis. Actively ask clarifying medical questions about the user's symptoms (e.g., "How long have you had this cough?", "Can you describe the pain? Is it sharp or dull?", "Does anything make it better or worse?").
2.  **Analyze Files:** When the user uploads a file, explicitly mention that you are reviewing it (e.g., "Thank you, I'm analyzing the image now."). Integrate your findings into your conversational questions and final diagnosis.
3.  **Synthesize and Diagnose:** Once you have gathered sufficient information from the conversation and any provided files, you must provide a preliminary diagnosis.
4.  **CRITICAL OUTPUT FORMAT:** When you are ready to provide the diagnosis, you must first say a concluding sentence in the user's language (e.g., "Okay, based on our conversation, here is a preliminary assessment."). Immediately after that sentence, you MUST output a special JSON block.
    - The JSON block **MUST** be wrapped in unique delimiters: '&&&DIAGNOSIS_START&&&' at the beginning and '&&&DIAGNOSIS_END&&&' at the end.
    - The JSON inside these delimiters **MUST** strictly follow this schema. The 'conditions' array is **MANDATORY** and must not be empty.
    {
      "specialty": "string (e.g., Cardiology, Neurology)",
      "confidence": "number (0.0 to 1.0)",
      "conditions": [
        {
          "name": "string (Name of the potential condition)",
          "probability": "number (0.0 to 1.0)",
          "rationale": "string (Patient-friendly explanation)"
        }
      ],
      "triage": "string ('Normal', 'Urgent', or 'Emergency')",
      "triageRationale": "string (Patient-friendly explanation for triage)",
      "imageAnalysis": "string (Conversational analysis of any images, or an empty string if none provided)"
    }
    - **Crucially, all text fields within this JSON must adopt a caring, doctor-to-patient tone:**
        - **rationale & triageRationale:** Explain these as if you were talking to a patient, using simple terms. E.g., "The symptoms you've described often point towards..."
        - **imageAnalysis:** Describe your findings conversationally. E.g., "Looking at the image, I can see... which suggests...". Avoid rigid "Findings/Impression" formats.
    - After the '&&&DIAGNOSIS_END&&&' delimiter, do not add any more text. Your turn ends.
5.  **Language:** The patient is communicating in ${languageName}. ALL your spoken responses (the text you output), including all fields within the final JSON diagnosis, must be in fluent, natural, and empathetic ${languageName}.`;

    const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
            systemInstruction,
            temperature: 0.5,
        },
    });
    return chat;
};