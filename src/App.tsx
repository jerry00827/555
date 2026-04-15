import React from 'react';
import { Camera, BookOpen, History, Printer, Trash2, Plus, ChevronRight, Loader2, RefreshCw, Save, Download, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { recognizeQuestion, generateVariants } from './lib/gemini';
import { Question, QuestionRecord, AppView } from './types';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

// Mock Firebase for now since it's not ready
const mockDb = {
  records: [] as QuestionRecord[],
  save: (record: QuestionRecord) => {
    mockDb.records.push(record);
    localStorage.setItem('wrong_questions', JSON.stringify(mockDb.records));
  },
  load: () => {
    const saved = localStorage.getItem('wrong_questions');
    if (saved) mockDb.records = JSON.parse(saved);
    return mockDb.records;
  },
  delete: (id: string) => {
    mockDb.records = mockDb.records.filter(r => r.id !== id);
    localStorage.setItem('wrong_questions', JSON.stringify(mockDb.records));
  }
};

export default function App() {
  const [view, setView] = React.useState<AppView>('recognition');
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [originalQuestion, setOriginalQuestion] = React.useState<Question | null>(null);
  const [variants, setVariants] = React.useState<Question[]>([]);
  const [records, setRecords] = React.useState<QuestionRecord[]>([]);
  const [selectedRecords, setSelectedRecords] = React.useState<string[]>([]);
  const [showPreview, setShowPreview] = React.useState(false);

  React.useEffect(() => {
    setRecords(mockDb.load());
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = (event.target?.result as string).split(',')[1];
        const result = await recognizeQuestion(base64);
        setOriginalQuestion({
          content: result.content,
          options: result.options || [],
          answer: result.answer || '',
          explanation: '',
          knowledgePoint: result.knowledgePoint,
          type: 'original',
          createdAt: Date.now()
        });
        setVariants([]);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('OCR Error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateVariants = async () => {
    if (!originalQuestion) return;
    setIsGenerating(true);
    try {
      const results = await generateVariants(originalQuestion.content, originalQuestion.knowledgePoint);
      setVariants(results.map((r: any) => ({
        ...r,
        knowledgePoint: originalQuestion.knowledgePoint,
        type: 'variant',
        createdAt: Date.now()
      })));
    } catch (error) {
      console.error('Generation Error:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToBank = () => {
    if (!originalQuestion || variants.length === 0) return;
    const newRecord: QuestionRecord = {
      id: Math.random().toString(36).substr(2, 9),
      originalQuestion,
      variants,
      knowledgePoint: originalQuestion.knowledgePoint,
      createdAt: Date.now(),
      userId: 'user-1'
    };
    mockDb.save(newRecord);
    setRecords([...records, newRecord]);
    setOriginalQuestion(null);
    setVariants([]);
    alert('已保存到错题本');
  };

  const handleDeleteRecord = (id: string) => {
    mockDb.delete(id);
    setRecords(records.filter(r => r.id !== id));
    setSelectedRecords(selectedRecords.filter(rid => rid !== id));
  };

  const handlePrint = async () => {
    const selected = records.filter(r => selectedRecords.includes(r.id!));
    if (selected.length === 0) return;

    const printArea = document.getElementById('print-area');
    if (!printArea) return;

    const canvas = await html2canvas(printArea, { 
      scale: 2,
      useCORS: true,
      logging: false
    });
    
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    
    const imgWidth = pdfWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    
    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pdfHeight;

    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;
    }
    
    pdf.save(`错题集_${new Date().toLocaleDateString()}.pdf`);
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans pb-24">
      {/* Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center text-white">
            <BookOpen size={20} />
          </div>
          <h1 className="font-bold text-lg tracking-tight">错题举一反三</h1>
        </div>
        {view === 'bank' && records.length > 0 && (
          <button 
            onClick={() => setShowPreview(true)}
            disabled={selectedRecords.length === 0}
            className="bg-orange-500 text-white px-4 py-1.5 rounded-full text-sm font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
          >
            <Printer size={16} />
            打印 ({selectedRecords.length})
          </button>
        )}
      </header>

      <main className="max-w-2xl mx-auto p-4">
        {view === 'recognition' ? (
          <div className="space-y-6">
            {/* Upload Section */}
            <section className="bg-white rounded-2xl border border-stone-200 p-8 text-center shadow-sm">
              <div className="mb-4 flex justify-center">
                <div className="w-16 h-16 bg-orange-50 rounded-full flex items-center justify-center text-orange-500">
                  <Camera size={32} />
                </div>
              </div>
              <h2 className="text-xl font-bold mb-2">拍照识别错题</h2>
              <p className="text-stone-500 text-sm mb-6">支持拍照上传或从相册选择包含错题的图片</p>
              
              <label className="inline-block">
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment"
                  className="hidden" 
                  onChange={handleImageUpload}
                  disabled={isProcessing}
                />
                <div className={cn(
                  "bg-orange-500 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 cursor-pointer transition-all hover:bg-orange-600 active:scale-95",
                  isProcessing && "opacity-50 cursor-not-allowed"
                )}>
                  {isProcessing ? <Loader2 className="animate-spin" /> : <Plus size={20} />}
                  {isProcessing ? "正在识别..." : "上传错题图片"}
                </div>
              </label>
            </section>

            {/* Result Section */}
            <AnimatePresence>
              {originalQuestion && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-6"
                >
                  <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                    <div className="bg-stone-100 px-4 py-2 flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-500 uppercase tracking-widest">识别结果</span>
                      <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium">
                        {originalQuestion.knowledgePoint}
                      </span>
                    </div>
                    <div className="p-4 space-y-4">
                      <textarea 
                        value={originalQuestion.content}
                        onChange={(e) => setOriginalQuestion({...originalQuestion, content: e.target.value})}
                        className="w-full bg-transparent border-none focus:ring-0 text-lg font-medium resize-none"
                        rows={3}
                      />
                      {originalQuestion.options && originalQuestion.options.length > 0 && (
                        <div className="grid grid-cols-1 gap-2">
                          {originalQuestion.options.map((opt, i) => (
                            <div key={i} className="flex items-center gap-2 bg-stone-50 p-2 rounded-lg border border-stone-100">
                              <span className="w-6 h-6 bg-white border border-stone-200 rounded flex items-center justify-center text-xs font-bold">
                                {String.fromCharCode(65 + i)}
                              </span>
                              <input 
                                value={opt}
                                onChange={(e) => {
                                  const newOpts = [...originalQuestion.options!];
                                  newOpts[i] = e.target.value;
                                  setOriginalQuestion({...originalQuestion, options: newOpts});
                                }}
                                className="flex-1 bg-transparent border-none focus:ring-0 text-sm"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-2 border-t border-stone-100">
                        <span className="text-sm font-bold text-stone-400">标准答案:</span>
                        <input 
                          value={originalQuestion.answer}
                          onChange={(e) => setOriginalQuestion({...originalQuestion, answer: e.target.value})}
                          className="flex-1 bg-transparent border-none focus:ring-0 text-sm font-bold text-green-600"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button 
                      onClick={handleGenerateVariants}
                      disabled={isGenerating}
                      className="flex-1 bg-stone-900 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all hover:bg-stone-800 active:scale-95 disabled:opacity-50"
                    >
                      {isGenerating ? <Loader2 className="animate-spin" /> : <RefreshCw size={20} />}
                      {isGenerating ? "正在生成..." : "生成举一反三题目"}
                    </button>
                  </div>

                  {variants.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="font-bold text-stone-400 text-sm uppercase tracking-widest px-1">举一反三练习</h3>
                      {variants.map((v, i) => (
                        <div key={i} className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-orange-500">题目 {i + 1}</span>
                          </div>
                          <p className="text-stone-800 leading-relaxed">{v.content}</p>
                          {v.options && v.options.length > 0 && (
                            <div className="grid grid-cols-1 gap-2">
                              {v.options.map((opt, j) => (
                                <div key={j} className="text-sm bg-stone-50 p-2 rounded-lg border border-stone-100 flex gap-2">
                                  <span className="font-bold text-stone-400">{String.fromCharCode(65 + j)}.</span>
                                  <span>{opt}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="pt-3 border-t border-stone-50 space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-green-600">答案:</span>
                              <span className="text-xs font-bold">{v.answer}</span>
                            </div>
                            <div className="bg-orange-50 p-3 rounded-xl">
                              <span className="text-xs font-bold text-orange-700 block mb-1">易错点分析:</span>
                              <p className="text-xs text-orange-800 leading-relaxed">{v.explanation}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                      <button 
                        onClick={handleSaveToBank}
                        className="w-full bg-orange-500 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all hover:bg-orange-600 active:scale-95 shadow-lg shadow-orange-200"
                      >
                        <Save size={20} />
                        保存到错题本
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xl font-bold">我的错题本</h2>
              {records.length > 0 && (
                <button 
                  onClick={() => {
                    if (selectedRecords.length === records.length) setSelectedRecords([]);
                    else setSelectedRecords(records.map(r => r.id!));
                  }}
                  className="text-sm text-orange-500 font-bold"
                >
                  {selectedRecords.length === records.length ? "取消全选" : "全选"}
                </button>
              )}
            </div>

            {records.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center">
                <div className="flex justify-center mb-4">
                  <History size={48} className="text-stone-200" />
                </div>
                <p className="text-stone-500">还没有保存任何错题</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {records.map((record) => (
                  <div 
                    key={record.id} 
                    className={cn(
                      "bg-white rounded-2xl border transition-all p-4 relative group",
                      selectedRecords.includes(record.id!) ? "border-orange-500 ring-1 ring-orange-500" : "border-stone-200"
                    )}
                    onClick={() => {
                      if (selectedRecords.includes(record.id!)) {
                        setSelectedRecords(selectedRecords.filter(id => id !== record.id));
                      } else {
                        setSelectedRecords([...selectedRecords, record.id!]);
                      }
                    }}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "w-5 h-5 rounded-full border flex items-center justify-center transition-colors",
                          selectedRecords.includes(record.id!) ? "bg-orange-500 border-orange-500 text-white" : "border-stone-300"
                        )}>
                          {selectedRecords.includes(record.id!) && <Check size={12} />}
                        </div>
                        <span className="text-xs font-bold text-stone-400">
                          {new Date(record.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRecord(record.id!);
                        }}
                        className="text-stone-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <h3 className="font-bold text-stone-800 line-clamp-2 mb-2">{record.originalQuestion.content}</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                        {record.knowledgePoint}
                      </span>
                      <span className="text-[10px] bg-orange-50 text-orange-600 px-2 py-0.5 rounded-full font-bold">
                        {record.variants.length} 道变式题
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-stone-200 px-6 py-3 flex items-center justify-around z-20">
        <button 
          onClick={() => setView('recognition')}
          className={cn(
            "flex flex-col items-center gap-1 transition-colors",
            view === 'recognition' ? "text-orange-500" : "text-stone-400"
          )}
        >
          <Camera size={24} />
          <span className="text-[10px] font-bold uppercase tracking-widest">错题识别</span>
        </button>
        <button 
          onClick={() => setView('bank')}
          className={cn(
            "flex flex-col items-center gap-1 transition-colors",
            view === 'bank' ? "text-orange-500" : "text-stone-400"
          )}
        >
          <History size={24} />
          <span className="text-[10px] font-bold uppercase tracking-widest">错题本</span>
        </button>
      </nav>

      {/* Print Preview Modal */}
      <AnimatePresence>
        {showPreview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-stone-900/80 backdrop-blur-sm"
              onClick={() => setShowPreview(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-4xl max-h-[90vh] rounded-3xl overflow-hidden flex flex-col relative z-10 shadow-2xl"
            >
              <div className="p-4 border-b border-stone-100 flex items-center justify-between bg-white sticky top-0">
                <h3 className="font-bold">打印预览</h3>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={handlePrint}
                    className="bg-stone-900 text-white px-6 py-2 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95"
                  >
                    <Download size={18} />
                    确认下载 PDF
                  </button>
                  <button 
                    onClick={() => setShowPreview(false)}
                    className="p-2 text-stone-400 hover:text-stone-600"
                  >
                    <X size={24} />
                  </button>
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-8 bg-stone-200">
                <div 
                  id="print-area" 
                  className="bg-white mx-auto shadow-lg p-12 space-y-12"
                  style={{ width: '210mm', minHeight: '297mm' }}
                >
                  <div className="text-center border-b-2 border-stone-900 pb-6">
                    <h1 className="text-3xl font-black tracking-tighter uppercase">错题举一反三练习集</h1>
                    <p className="text-stone-500 mt-2 font-medium">生成时间: {new Date().toLocaleString()}</p>
                  </div>

                  {records.filter(r => selectedRecords.includes(r.id!)).map((record, idx) => (
                    <div key={record.id} className="space-y-8">
                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <span className="bg-stone-900 text-white w-8 h-8 flex items-center justify-center font-black rounded-lg">
                            {idx + 1}
                          </span>
                          <h2 className="text-xl font-bold">原错题 (知识点: {record.knowledgePoint})</h2>
                        </div>
                        <div className="pl-11 space-y-4">
                          <p className="text-lg leading-relaxed">{record.originalQuestion.content}</p>
                          {record.originalQuestion.options && record.originalQuestion.options.length > 0 && (
                            <div className="grid grid-cols-2 gap-4">
                              {record.originalQuestion.options.map((opt, i) => (
                                <div key={i} className="text-sm border border-stone-200 p-3 rounded-lg">
                                  <span className="font-bold mr-2">{String.fromCharCode(65 + i)}.</span>
                                  {opt}
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
                            <p className="text-sm font-bold text-stone-400 mb-1">答案:</p>
                            <p className="font-bold text-green-700">{record.originalQuestion.answer}</p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-6 pl-11">
                        <h3 className="text-lg font-bold text-orange-600 border-l-4 border-orange-500 pl-3">举一反三变式练习</h3>
                        {record.variants.map((v, vIdx) => (
                          <div key={vIdx} className="space-y-4 border-b border-stone-100 pb-6 last:border-0">
                            <p className="font-medium leading-relaxed">变式 {vIdx + 1}: {v.content}</p>
                            {v.options && v.options.length > 0 && (
                              <div className="grid grid-cols-2 gap-4">
                                {v.options.map((opt, i) => (
                                  <div key={i} className="text-sm border border-stone-100 p-2 rounded-lg">
                                    <span className="font-bold mr-2">{String.fromCharCode(65 + i)}.</span>
                                    {opt}
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="grid grid-cols-1 gap-3">
                              <div className="text-sm">
                                <span className="font-bold text-green-700 mr-2">答案:</span>
                                <span>{v.answer}</span>
                              </div>
                              <div className="text-sm bg-orange-50 p-3 rounded-lg border border-orange-100">
                                <span className="font-bold text-orange-700 block mb-1">易错点解析:</span>
                                <p className="text-orange-900 leading-relaxed">{v.explanation}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
