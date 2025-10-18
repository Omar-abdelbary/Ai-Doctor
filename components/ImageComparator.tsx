import React, { useState, useRef, useCallback } from 'react';
import ChevronsLeftRightIcon from './icons/ChevronsLeftRightIcon';

interface ImageComparatorProps {
  original: string;
  annotated: string;
  id: string;
}

const ImageComparator: React.FC<ImageComparatorProps> = ({ original, annotated, id }) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSliderPosition(Number(e.target.value));
  };
  
  return (
    <div
      ref={containerRef}
      className="image-comparator aspect-square w-full"
    >
      <img
        src={original}
        alt="Original scan"
        className="original-image"
        draggable="false"
      />
      <img
        src={annotated}
        alt="AI-annotated scan"
        className="annotated-image"
        style={{ clipPath: `polygon(0 0, ${sliderPosition}% 0, ${sliderPosition}% 100%, 0 100%)` }}
        draggable="false"
      />
      <div
        className="comparator-slider"
        style={{ left: `${sliderPosition}%` }}
      >
        <div className="comparator-handle">
            <ChevronsLeftRightIcon className="w-6 h-6 text-slate-800" />
        </div>
      </div>
      <input
        type="range"
        min="0"
        max="100"
        value={sliderPosition}
        onChange={handleSliderChange}
        className="comparator-range"
        aria-label="Image comparison slider"
        id={id}
      />
    </div>
  );
};

export default ImageComparator;