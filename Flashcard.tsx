import React, { useState } from 'react';
import { DictionaryEntry } from '../types';
import AudioButton from './AudioButton';

interface FlashcardProps {
  entry: DictionaryEntry;
}

const Flashcard: React.FC<FlashcardProps> = ({ entry }) => {
  const [isFlipped, setIsFlipped] = useState(false);

  return (
    <div 
      className="w-full max-w-sm h-96 cursor-pointer perspective-1000 mx-auto"
      onClick={() => setIsFlipped(!isFlipped)}
    >
      <div className={`relative w-full h-full text-center transition-transform duration-700 transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
        
        {/* Front */}
        <div className="absolute w-full h-full bg-white rounded-2xl shadow-xl p-6 backface-hidden flex flex-col items-center justify-center border-2 border-secondary/20">
          <div className="text-sm font-semibold text-secondary uppercase tracking-widest mb-4">Target Word</div>
          <h2 className="text-4xl font-bold text-dark mb-4">{entry.wordTarget}</h2>
           {entry.imageUrl ? (
            <img src={entry.imageUrl} alt={entry.wordTarget} className="w-32 h-32 object-cover rounded-full mb-4 shadow-md bg-gray-100" />
          ) : (
            <div className="w-32 h-32 rounded-full bg-secondary/10 flex items-center justify-center mb-4">
                <span className="text-4xl">?</span>
            </div>
          )}
           <div onClick={(e) => e.stopPropagation()}>
               <AudioButton text={entry.wordTarget} size="lg" />
           </div>
           <p className="mt-4 text-gray-400 text-sm">Tap to flip</p>
        </div>

        {/* Back */}
        <div className="absolute w-full h-full bg-gradient-to-br from-primary/10 to-accent/10 rounded-2xl shadow-xl p-6 backface-hidden rotate-y-180 flex flex-col overflow-y-auto">
          <div className="text-sm font-semibold text-primary uppercase tracking-widest mb-2 text-center">Definition</div>
          <p className="text-lg font-medium text-dark text-center mb-4">{entry.definition}</p>
          
          <div className="mt-auto space-y-3 text-left">
            {entry.examples.map((ex, i) => (
              <div key={i} className="bg-white/60 p-2 rounded-lg text-sm">
                <p className="font-semibold text-secondary">{ex.target}</p>
                <p className="text-gray-600">{ex.native}</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Flashcard;
