import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function recognizeQuestion(base64Image: string) {
  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash-exp", // Using flash for speed and OCR
    contents: [
      {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image,
            },
          },
          {
            text: `请识别图片中的错题。提取题目文本、选项（如有）、标准答案（如有）。同时判断该题的核心知识点（如“一元二次方程”、“现在完成时”等）。
            请以 JSON 格式返回，包含字段：content (题目文本), options (数组), answer (标准答案), knowledgePoint (核心知识点)。`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          content: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          answer: { type: Type.STRING },
          knowledgePoint: { type: Type.STRING },
        },
        required: ["content", "knowledgePoint"],
      },
    },
  });

  return JSON.parse(response.text);
}

export async function generateVariants(originalQuestion: string, knowledgePoint: string) {
  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash-exp",
    contents: [
      {
        parts: [
          {
            text: `基于以下原题和知识点，生成 3 道“举一反三”的变式题。
            原题：${originalQuestion}
            知识点：${knowledgePoint}
            
            要求：
            1. 覆盖同一知识点的不同角度或变式。
            2. 难度与原题相当或略有梯度。
            3. 每道题附带正确答案和侧重“易错点分析”的解析。
            
            请以 JSON 数组格式返回，每个对象包含字段：content (题目文本), options (数组), answer (正确答案), explanation (易错点解析)。`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            content: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            answer: { type: Type.STRING },
            explanation: { type: Type.STRING },
          },
          required: ["content", "answer", "explanation"],
        },
      },
    },
  });

  return JSON.parse(response.text);
}
