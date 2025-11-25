import React, { useState, useEffect, useRef } from 'react';
import { 
  Language, 
  SUPPORTED_LANGUAGES, 
  DictionaryEntry, 
  AppView, 
  NotebookStory 
} from './types';
import { 
  lookupWord, 
  generateIllustration, 
  generateStoryFromWords, 
  chatAboutWord 
} from './services/gemini';
import AudioButton from './components/AudioButton';
import RecordButton from './components/RecordButton';
import Flashcard from './components/Flashcard';

export default function App() {
  // --- State ---
  const [nativeLang, setNativeLang] = useState<Language>('Chinese');
  const [targetLang, setTargetLang] = useState<Language>('English');
  const [view, setView] = useState<AppView>('home');
  
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const [currentEntry, setCurrentEntry] = useState<DictionaryEntry | null>(null);
  
  // Notebook Persistence
  const [notebook, setNotebook] = useState<DictionaryEntry[]>(() => {
    const saved = localStorage.getItem('ls_notebook');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [story, setStory] = useState<NotebookStory | null>(null);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);

  // Chat State
  const [chatMessages, setChatMessages] = useState<{role: 'user' | 'model', text: string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);

  // --- Effects ---
  useEffect(() => {
    localStorage.setItem('ls_notebook', JSON.stringify(notebook));
  }, [notebook]);

  // --- Actions ---

  const handleSearch = async () => {
    if (!inputText.trim()) return;
    setIsLoading(true);
    setView('result');
    setChatMessages([]);
    setStory(null);
    
    try {
      // 1. Get Textual Data
      const data = await lookupWord(inputText, nativeLang, targetLang);
      
      const entryId = Date.now().toString();
      const newEntry: DictionaryEntry = {
        id: entryId,
        wordTarget: data.word_in_target,
        wordNative: inputIsNative(inputText, nativeLang) ? inputText : data.definition_in_native, // Simplification
        pronunciation: data.pronunciation_guide,
        definition: data.definition_in_native,
        examples: data.examples.map(ex => ({target: ex.sentence_in_target, native: ex.translation_in_native})),
        timestamp: Date.now()
      };

      setCurrentEntry(newEntry);

      // 2. Generate Image in parallel (update state when done)
      generateIllustration(newEntry.wordTarget).then(url => {
        if (url) {
          setCurrentEntry(prev => prev ? { ...prev, imageUrl: url } : null);
        }
      });

    } catch (error) {
      console.error(error);
      alert("Something went wrong. Please try again.");
      setView('home');
    } finally {
      setIsLoading(false);
    }
  };

  const saveToNotebook = () => {
    if (currentEntry && !notebook.find(n => n.id === currentEntry.id)) {
      setNotebook([currentEntry, ...notebook]);
    }
  };

  const generateStory = async () => {
    if (notebook.length < 3) {
      alert("Save at least 3 words to generate a story!");
      return;
    }
    setIsGeneratingStory(true);
    try {
      // Pick random 5 words or last 10
      const wordsToUse = notebook.slice(0, 10).map(n => n.wordTarget);
      const storyData = await generateStoryFromWords(wordsToUse, nativeLang, targetLang);
      setStory({
        title: storyData.title,
        content: storyData.content,
        wordIds: []
      });
    } catch (e) {
      console.error(e);
      alert("Failed to generate story.");
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const handleChatSend = async () => {
    if (!chatInput.trim() || !currentEntry) return;
    const msg = chatInput;
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: msg }]);
    setIsChatting(true);

    try {
      // Convert history format for Gemini
      const historyForApi = chatMessages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));
      
      const reply = await chatAboutWord(historyForApi, msg, currentEntry.wordTarget);
      setChatMessages(prev => [...prev, { role: 'model', text: reply }]);
    } catch (e) {
      console.error(e);
      setChatMessages(prev => [...prev, { role: 'model', text: "Sorry, I couldn't answer that right now." }]);
    } finally {
      setIsChatting(false);
    }
  };

  // Helper (very naive check, better to trust API return but for UI/UX input handling)
  const inputIsNative = (text: string, lang: string) => true; 

  // --- Renderers ---

  const renderHome = () => (
    <div className="flex flex-col h-full items-center justify-center p-6 space-y-8 animate-in fade-in zoom-in duration-500">
      <div className="text-center space-y-2">
        <h1 className="text-5xl font-extrabold text-primary tracking-tight">LinguaSpark</h1>
        <p className="text-gray-500">Your AI Visual Dictionary</p>
      </div>

      <div className="w-full max-w-md bg-white p-6 rounded-3xl shadow-xl space-y-6 border border-gray-100">
        <div className="flex justify-between items-center space-x-4">
          <div className="flex-1">
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">I speak</label>
            <select 
              value={nativeLang} 
              onChange={(e) => setNativeLang(e.target.value as Language)}
              className="w-full bg-gray-50 border-none rounded-xl py-3 px-4 text-dark font-semibold focus:ring-2 focus:ring-primary"
            >
              {SUPPORTED_LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div className="text-gray-300">
             <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
          </div>
          <div className="flex-1">
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">I'm learning</label>
             <select 
              value={targetLang} 
              onChange={(e) => setTargetLang(e.target.value as Language)}
              className="w-full bg-gray-50 border-none rounded-xl py-3 px-4 text-dark font-semibold focus:ring-2 focus:ring-secondary"
            >
              {SUPPORTED_LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        </div>

        <div className="relative">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Type in ${nativeLang}...`}
            className="w-full h-32 bg-gray-50 rounded-2xl p-4 text-lg resize-none border-2 border-transparent focus:border-secondary focus:bg-white transition-all outline-none"
          />
          <div className="absolute bottom-4 right-4">
            {inputText.length === 0 && (
               <RecordButton onTranscription={setInputText} nativeLang={nativeLang} />
            )}
          </div>
        </div>

        <button 
          onClick={handleSearch}
          disabled={!inputText}
          className="w-full bg-dark text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all disabled:opacity-50 disabled:hover:translate-y-0"
        >
          {isLoading ? 'Thinking...' : 'Spark Meaning ✨'}
        </button>
      </div>
    </div>
  );

  const renderResult = () => {
    if (!currentEntry) return null;

    const isSaved = notebook.some(n => n.id === currentEntry.id);

    return (
      <div className="h-full overflow-y-auto pb-24 bg-gray-50">
        {/* Header Image Area */}
        <div className="relative w-full h-64 bg-white flex items-center justify-center overflow-hidden rounded-b-[3rem] shadow-sm">
           {currentEntry.imageUrl ? (
             <img src={currentEntry.imageUrl} alt={currentEntry.wordTarget} className="w-full h-full object-cover opacity-90" />
           ) : (
             <div className="text-gray-300 animate-pulse flex flex-col items-center">
                <svg className="w-16 h-16 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                <span className="text-sm font-medium">Drawing concept...</span>
             </div>
           )}
           <button 
             onClick={() => setView('home')} 
             className="absolute top-4 left-4 bg-white/80 p-2 rounded-full backdrop-blur-sm shadow-sm"
           >
             <svg className="w-6 h-6 text-dark" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
           </button>
        </div>

        <div className="px-6 py-8 space-y-8 max-w-2xl mx-auto">
          {/* Main Word */}
          <div className="text-center space-y-2">
            <h2 className="text-4xl font-black text-dark tracking-tight flex items-center justify-center gap-3">
              {currentEntry.wordTarget}
              <AudioButton text={currentEntry.wordTarget} size="lg" />
            </h2>
            <p className="text-gray-400 font-mono text-sm">/{currentEntry.pronunciation}/</p>
            <p className="text-xl text-primary font-medium pt-2">{currentEntry.definition}</p>
          </div>

          {/* Action */}
          <div className="flex justify-center">
             <button 
              onClick={saveToNotebook}
              disabled={isSaved}
              className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all ${isSaved ? 'bg-green-100 text-green-600' : 'bg-dark text-white shadow-lg hover:scale-105'}`}
             >
               {isSaved ? (
                 <>
                   <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                   Saved
                 </>
               ) : (
                 <>
                   <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                   Save to Notebook
                 </>
               )}
             </button>
          </div>

          {/* Examples */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">Examples</h3>
            {currentEntry.examples.map((ex, idx) => (
              <div key={idx} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex gap-4 items-start">
                <AudioButton text={ex.target} size="sm" className="mt-1 flex-shrink-0" />
                <div>
                  <p className="text-lg font-medium text-dark leading-snug">{ex.target}</p>
                  <p className="text-gray-500 mt-1">{ex.native}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Chat Interface */}
          <div className="bg-white rounded-3xl p-1 shadow-sm border border-gray-100 overflow-hidden">
             <div className="bg-secondary/10 px-4 py-2 text-secondary text-sm font-bold">Ask AI Tutor</div>
             <div className="p-4 space-y-4 max-h-64 overflow-y-auto">
                {chatMessages.length === 0 && <p className="text-center text-gray-400 text-sm italic">Have questions about this word? Ask away!</p>}
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                     <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-dark text-white rounded-br-none' : 'bg-gray-100 text-dark rounded-bl-none'}`}>
                        {msg.text}
                     </div>
                  </div>
                ))}
             </div>
             <div className="p-2 flex gap-2 border-t border-gray-100">
                <input 
                  className="flex-1 bg-gray-50 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/50"
                  placeholder="Ask a question..."
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleChatSend()}
                />
                <button onClick={handleChatSend} disabled={isChatting} className="bg-secondary p-2 rounded-xl text-white">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                </button>
             </div>
          </div>
        </div>
      </div>
    );
  };

  const renderNotebook = () => (
    <div className="h-full flex flex-col bg-gray-50 pb-20">
      <div className="bg-white p-6 shadow-sm z-10 sticky top-0">
        <h2 className="text-3xl font-extrabold text-dark">My Notebook</h2>
        <div className="flex justify-between items-center mt-2">
            <p className="text-gray-500 text-sm">{notebook.length} words collected</p>
            <button 
                onClick={generateStory}
                disabled={isGeneratingStory || notebook.length < 3}
                className="text-xs bg-accent text-dark font-bold px-3 py-1.5 rounded-lg shadow-sm hover:bg-yellow-300 transition-colors disabled:opacity-50"
            >
                {isGeneratingStory ? 'Weaving Story...' : 'Generate Story'}
            </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {story && (
             <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl p-6 text-white shadow-lg mb-6 relative overflow-hidden group">
                <div className="relative z-10">
                    <div className="flex justify-between items-start">
                         <h3 className="text-xl font-bold mb-2">{story.title}</h3>
                         <button onClick={() => setStory(null)} className="text-white/60 hover:text-white">x</button>
                    </div>
                    <p className="leading-relaxed opacity-90 text-sm">{story.content}</p>
                    <div className="mt-4 flex justify-end">
                       <AudioButton text={story.content} className="text-white bg-white/20 hover:bg-white/30" />
                    </div>
                </div>
                <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
             </div>
        )}

        {notebook.length === 0 ? (
          <div className="text-center py-20 opacity-50">
             <div className="text-6xl mb-4">📓</div>
             <p>Your notebook is empty.</p>
             <button onClick={() => setView('home')} className="mt-4 text-primary font-bold underline">Go find words!</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
             {notebook.map((entry) => (
               <div key={entry.id} onClick={() => { setCurrentEntry(entry); setView('result'); }} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between cursor-pointer hover:bg-gray-50">
                  <div className="flex items-center gap-4">
                     {entry.imageUrl ? (
                         <img src={entry.imageUrl} className="w-12 h-12 rounded-lg object-cover bg-gray-100" />
                     ) : (
                         <div className="w-12 h-12 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary font-bold text-xs">IMG</div>
                     )}
                     <div>
                         <h4 className="font-bold text-dark">{entry.wordTarget}</h4>
                         <p className="text-xs text-gray-500">{entry.definition}</p>
                     </div>
                  </div>
                  <svg className="w-5 h-5 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
               </div>
             ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderStudy = () => {
     if (notebook.length === 0) {
        return (
             <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-gray-50">
                <p className="text-gray-500 mb-4">Add words to your notebook to unlock Study Mode.</p>
                <button onClick={() => setView('home')} className="bg-primary text-white px-6 py-2 rounded-full font-bold">Start Learning</button>
             </div>
        )
     }

     return (
         <div className="h-full bg-dark flex flex-col items-center justify-center p-4 pb-24 relative overflow-hidden">
             {/* Background Decoration */}
             <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
                 <div className="absolute top-10 left-10 w-64 h-64 bg-secondary rounded-full filter blur-3xl"></div>
                 <div className="absolute bottom-10 right-10 w-64 h-64 bg-primary rounded-full filter blur-3xl"></div>
             </div>
             
             <h2 className="text-white/80 uppercase tracking-[0.2em] text-sm font-bold mb-8 z-10">Flashcards</h2>
             
             <div className="w-full max-w-md z-10 h-[500px] overflow-y-scroll snap-y snap-mandatory no-scrollbar">
                {notebook.map((entry, i) => (
                    <div key={entry.id} className="h-full w-full flex items-center justify-center snap-center p-4">
                        <Flashcard entry={entry} />
                    </div>
                ))}
             </div>
             <p className="text-white/40 text-xs mt-4">Scroll for more • Tap to flip</p>
         </div>
     )
  }

  // --- Bottom Navigation ---
  const renderNav = () => (
    <div className="fixed bottom-0 left-0 w-full bg-white border-t border-gray-100 flex justify-around items-center p-3 pb-6 shadow-[0_-5px_20px_rgba(0,0,0,0.05)] z-50">
      <button onClick={() => setView('home')} className={`flex flex-col items-center space-y-1 ${view === 'home' || view === 'result' ? 'text-primary' : 'text-gray-400'}`}>
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
        <span className="text-[10px] font-bold">Search</span>
      </button>
      <button onClick={() => setView('notebook')} className={`flex flex-col items-center space-y-1 ${view === 'notebook' ? 'text-primary' : 'text-gray-400'}`}>
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
        <span className="text-[10px] font-bold">Notebook</span>
      </button>
      <button onClick={() => setView('study')} className={`flex flex-col items-center space-y-1 ${view === 'study' ? 'text-primary' : 'text-gray-400'}`}>
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
        <span className="text-[10px] font-bold">Study</span>
      </button>
    </div>
  );

  return (
    <div className="h-full w-full max-w-lg mx-auto bg-white relative shadow-2xl overflow-hidden">
      {/* View Content */}
      <div className="h-full overflow-hidden">
        {view === 'home' && renderHome()}
        {view === 'result' && renderResult()}
        {view === 'notebook' && renderNotebook()}
        {view === 'study' && renderStudy()}
      </div>
      
      {/* Global Nav */}
      {renderNav()}
    </div>
  );
}
