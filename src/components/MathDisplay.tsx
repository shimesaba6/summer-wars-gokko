import React, { useMemo } from 'react';
import katex from 'katex';

interface MathDisplayProps {
  latex: string;
  className?: string;
}

export const MathDisplay: React.FC<MathDisplayProps> = ({
  latex,
  className = '',
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: true,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex]);

  return (
    <div
      className={`overflow-x-auto max-w-full text-[#11131b] ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
