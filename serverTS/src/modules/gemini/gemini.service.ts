import { ai } from '@/config/gemini.js';
import { env } from '@/config/env.js';

const TASK_SYSTEM_INSTRUCTION = `You are an expert project management AI. Your job is to generate clear, structured, well-formatted Markdown for task management. 
- OUTPUT ONLY VALID RAW MARKDOWN. 
- Do not wrap the output in triple backtick markdown code blocks (e.g., do NOT start with \`\`\`markdown).
- Do not include conversational intros, outros, or explanations before or after the text.`;

export const generateTaskMarkdown = async (promptText: string): Promise<string> => {
    try {
        const response = await ai.models.generateContent({
            model: env.GEMINI_MODEL,
            contents: promptText,
            config: {
                systemInstruction: TASK_SYSTEM_INSTRUCTION,
                temperature: 0.2,
            },
        });

        if (!response.text) {
            throw new Error('Gemini returned an empty response');
        }

        return response.text;
    } catch (error) {
        console.error('Error in AI Model:', error);
        throw new Error('Failed to generate content from Gemini API');
    }
};