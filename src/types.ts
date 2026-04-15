export interface Question {
  id?: string;
  content: string;
  options?: string[];
  answer: string;
  explanation: string;
  knowledgePoint: string;
  type: 'original' | 'variant';
  createdAt: number;
}

export interface QuestionRecord {
  id?: string;
  originalQuestion: Question;
  variants: Question[];
  knowledgePoint: string;
  createdAt: number;
  userId: string;
}

export type AppView = 'recognition' | 'bank';
