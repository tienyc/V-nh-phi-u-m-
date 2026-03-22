import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Bone, Image as ImageIcon, Download, Loader2, Printer, AlertCircle, Sparkles } from 'lucide-react';

const INJURY_TYPES = [
  { id: 'fracture', label: 'Gãy xương (Bone Fracture)', prompt: 'Simple clean line drawing, black and white, medical diagram style, clear background. Focus on the bone structure and the fracture.' },
  { id: 'wound', label: 'Vết thương phần mềm (Soft Tissue Wound)', prompt: 'Hand-drawn 3D anatomical illustration of the human body surface, showing the external wound. DO NOT show internal bones. Clinical, clean background, soft lighting, educational medical art.' }
];

export default function App() {
  const [description, setDescription] = useState('');
  const [selectedType, setSelectedType] = useState(INJURY_TYPES[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!description.trim()) {
      setError('Vui lòng nhập mô tả tổn thương.');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setGeneratedImage(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      // Step 1: Enhance the prompt using a text model to get a highly descriptive English prompt
      const promptEnhancer = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `You are an expert medical illustrator and prompt engineer. 
        A Vietnamese orthopedic surgeon has provided the following injury description: "${description}".
        
        Translate this into a highly detailed English prompt for an AI image generator. 
        The required style and focus is: ${selectedType.prompt}.
        
        CRITICAL INSTRUCTIONS:
        - The image MUST be educational and clinical.
        - DO NOT include photorealistic gore, blood, or disturbing elements (this will trigger safety filters).
        - If it is a bone fracture, focus on the bone structure and joint alignment.
        - If it is a soft tissue wound, focus on the surface anatomy and DO NOT show internal bones.
        - Output ONLY the final English prompt string, nothing else.`,
      });

      const enhancedPrompt = promptEnhancer.text?.trim() || description;

      // Step 2: Generate the image
      const imageResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { text: enhancedPrompt }
          ]
        },
        config: {
          imageConfig: {
            aspectRatio: '1:1',
          }
        }
      });

      // Extract the image
      let base64Image = null;
      if (imageResponse.candidates && imageResponse.candidates[0]?.content?.parts) {
        for (const part of imageResponse.candidates[0].content.parts) {
          if (part.inlineData) {
            base64Image = part.inlineData.data;
            break;
          }
        }
      }

      if (base64Image) {
        setGeneratedImage(`data:image/png;base64,${base64Image}`);
      } else {
        throw new Error('Không thể tạo hình ảnh từ mô tả này. Vui lòng thử lại với mô tả khác.');
      }

    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Đã xảy ra lỗi trong quá trình tạo ảnh. Vui lòng thử lại.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    const a = document.createElement('a');
    a.href = generatedImage;
    a.download = `ortho-sketch-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrint = () => {
    if (!generatedImage) return;
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>In Hình Ảnh Tổn Thương</title>
            <style>
              body { margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh; }
              img { max-width: 100%; max-height: 100%; object-fit: contain; }
            </style>
          </head>
          <body>
            <img src="${generatedImage}" onload="window.print();window.close()" />
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-200">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 text-blue-600">
            <Bone className="w-6 h-6" />
            <h1 className="text-xl font-semibold tracking-tight">OrthoSketch</h1>
          </div>
          <div className="text-sm text-slate-500 font-medium hidden sm:block">
            Trợ lý Hình ảnh Chấn thương Chỉnh hình
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Controls */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-500" />
                Mô tả tổn thương
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label htmlFor="description" className="block text-sm font-medium text-slate-700 mb-1">
                    Chi tiết chấn thương (Tiếng Việt)
                  </label>
                  <textarea
                    id="description"
                    rows={4}
                    className="w-full rounded-xl border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-3 border resize-none"
                    placeholder="VD: Gãy hở 1/3 dưới xương chày phải, di lệch gập góc..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    AI sẽ tự động dịch sang thuật ngữ y khoa tiếng Anh và tối ưu hóa để tạo ảnh.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Loại tổn thương (Tự động áp dụng phong cách vẽ)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {INJURY_TYPES.map((type) => (
                      <button
                        key={type.id}
                        onClick={() => setSelectedType(type)}
                        className={`px-4 py-3 text-sm font-medium rounded-xl border text-left transition-colors ${
                          selectedType.id === type.id
                            ? 'bg-blue-50 border-blue-200 text-blue-700 ring-1 ring-blue-500'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {type.label}
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <div className="p-4 bg-red-50 text-red-700 rounded-xl text-sm flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <p>{error}</p>
                  </div>
                )}

                <button
                  onClick={handleGenerate}
                  disabled={isGenerating || !description.trim()}
                  className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Đang tạo hình ảnh...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-5 h-5" />
                      Tạo Hình Ảnh
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Tips Card */}
            <div className="bg-blue-50/50 rounded-2xl border border-blue-100 p-6">
              <h3 className="text-sm font-semibold text-blue-900 mb-2">Mẹo tạo ảnh tốt nhất:</h3>
              <ul className="text-sm text-blue-800 space-y-2 list-disc list-inside">
                <li>Nêu rõ vị trí giải phẫu (VD: 1/3 giữa xương đùi).</li>
                <li>Mô tả loại gãy/trật (VD: gãy chéo vát, trật ra trước).</li>
                <li>Tránh dùng từ ngữ quá máu me để không bị bộ lọc an toàn chặn.</li>
              </ul>
            </div>
          </div>

          {/* Right Column: Preview */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden h-full min-h-[500px] flex flex-col">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h2 className="text-sm font-medium text-slate-700">Kết quả xem trước</h2>
                <div className="flex gap-2">
                  <button
                    onClick={handlePrint}
                    disabled={!generatedImage}
                    className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="In ảnh"
                  >
                    <Printer className="w-5 h-5" />
                  </button>
                  <button
                    onClick={handleDownload}
                    disabled={!generatedImage}
                    className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Tải xuống"
                  >
                    <Download className="w-5 h-5" />
                  </button>
                </div>
              </div>
              
              <div className="flex-1 p-6 flex items-center justify-center bg-slate-100/50 relative">
                {isGenerating ? (
                  <div className="flex flex-col items-center text-slate-400">
                    <Loader2 className="w-10 h-10 animate-spin mb-4 text-blue-500" />
                    <p className="text-sm font-medium">AI đang vẽ mô phỏng...</p>
                    <p className="text-xs mt-1">Quá trình này có thể mất 10-15 giây</p>
                  </div>
                ) : generatedImage ? (
                  <img 
                    src={generatedImage} 
                    alt="Generated medical illustration" 
                    className="max-w-full max-h-[600px] object-contain rounded-lg shadow-sm"
                  />
                ) : (
                  <div className="flex flex-col items-center text-slate-400 text-center max-w-sm">
                    <ImageIcon className="w-16 h-16 mb-4 opacity-50" />
                    <p className="text-sm">Hình ảnh minh họa sẽ xuất hiện ở đây sau khi bạn nhấn "Tạo Hình Ảnh".</p>
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
