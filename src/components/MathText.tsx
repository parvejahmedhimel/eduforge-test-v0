import React, { useMemo } from 'react';
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';
import DOMPurify from 'dompurify';

interface MathTextProps {
  /**
   * Upstream data can be messy (null/number/object) depending on import sources.
   * We normalize to string to prevent runtime crashes (e.g. `e.match is not a function`).
   */
  text: unknown;
  className?: string;
  block?: boolean;
}

// Allowed HTML tags for scientific notation and images
const ALLOWED_TAGS = ['sub', 'sup', 'em', 'strong', 'b', 'i', 'u', 'br', 'span', 'p', 'div', 'code', 'pre', 'mark', 'small', 'big', 'del', 's', 'ins', 'q', 'abbr', 'cite', 'dfn', 'var', 'samp', 'kbd', 'img'];
const ALLOWED_ATTR = ['class', 'style', 'title', 'src', 'alt', 'width', 'height'];

// Sanitize HTML to only allow safe tags
const sanitizeHtml = (html: string): string => {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
  });
};

// Check if text contains HTML tags
const containsHtmlTags = (text: string): boolean => {
  return /<(sub|sup|em|strong|b|i|u|br|span|p|div|code|pre|mark|small|big|del|s|ins|q|abbr|cite|dfn|var|samp|kbd|img)[^>]*>/i.test(text);
};

// Check if text has mathy class wrapper - indicates it should be treated as math
const hasMathyClass = (text: string): boolean => {
  return /class\s*=\s*["']?["']?mathy["']?["']?/i.test(text) || 
         /class\s*=\s*["']mathy["']/i.test(text);
};

// Strip outer wrapper tags like <p class="mathy">...</p> and return inner content
const stripOuterWrapper = (text: string): string => {
  // Match patterns like "<p class="mathy">content</p>" or '<p class=""mathy"">content'
  const wrapperMatch = text.match(/^["']?<p[^>]*>(.*)$/is);
  if (wrapperMatch) {
    let content = wrapperMatch[1];
    // Remove closing </p> if present, and any trailing quote
    content = content.replace(/<\/p>["']?$/i, '').replace(/["']$/, '');
    return content.trim();
  }
  // Also handle cases where it starts with a quote
  const quotedMatch = text.match(/^["']<p[^>]*>(.*)["']?$/is);
  if (quotedMatch) {
    let content = quotedMatch[1];
    content = content.replace(/<\/p>["']?$/i, '');
    return content.trim();
  }
  return text;
};

// Check if text is already valid LaTeX (has proper delimiters or LaTeX commands)
const isAlreadyLatex = (text: string): boolean => {
  // Check for proper LaTeX commands with backslashes (including vec, hat for vectors)
  return /\\(frac|sqrt|lim|sum|prod|int|sin|cos|tan|cot|sec|csc|log|ln|alpha|beta|gamma|delta|Delta|theta|varphi|phi|pi|Pi|sigma|Sigma|omega|Omega|epsilon|varepsilon|eta|lambda|mu|nu|rho|tau|kappa|chi|psi|Psi|xi|zeta|infty|pm|mp|times|div|leq|geq|neq|approx|propto|to|rightarrow|leftarrow|cdot|text|left|right|over|displaystyle|vec|hat|perp|parallel|circ)/.test(text);
};

// Convert simple math notation to LaTeX (only for plain text without LaTeX commands)
const convertSimpleToLatex = (text: string): string => {
  let result = text;
  
  // Remove invisible function application character (⁡) and backticks
  result = result.replace(/⁡/g, '');
  result = result.replace(/`/g, '');
  
  // ===== VECTOR NOTATION (must be processed FIRST before other patterns) =====
  // Convert hati, hatj, hatk to proper LaTeX hat notation (unit vectors)
  result = result.replace(/hati/g, '\\hat{i}');
  result = result.replace(/hatj/g, '\\hat{j}');
  result = result.replace(/hatk/g, '\\hat{k}');
  result = result.replace(/hatn/g, '\\hat{n}');
  result = result.replace(/hatr/g, '\\hat{r}');
  
  // Convert vecA, vecB, etc. to \vec{A}, \vec{B} (vectors with capital letters)
  result = result.replace(/vec([A-Z])/g, '\\vec{$1}');
  // Also handle lowercase: veca, vecb -> \vec{a}, \vec{b}
  result = result.replace(/vec([a-z])(?![a-z])/g, '\\vec{$1}');
  
  // Convert xx to \times (cross product - common in Testmoz)
  result = result.replace(/xx/g, '\\times ');
  
  // ===== UNICODE SYMBOLS =====
  // Convert Unicode symbols to LaTeX
  result = result.replace(/→/g, '\\to ');
  result = result.replace(/←/g, '\\leftarrow ');
  result = result.replace(/↔/g, '\\leftrightarrow ');
  result = result.replace(/∞/g, '\\infty ');
  result = result.replace(/∫/g, '\\int');
  result = result.replace(/∑/g, '\\sum');
  result = result.replace(/∏/g, '\\prod');
  result = result.replace(/√/g, '\\sqrt');
  result = result.replace(/≠/g, '\\neq ');
  result = result.replace(/≤/g, '\\leq ');
  result = result.replace(/≥/g, '\\geq ');
  result = result.replace(/≈/g, '\\approx ');
  result = result.replace(/±/g, '\\pm ');
  result = result.replace(/×/g, '\\times ');
  result = result.replace(/÷/g, '\\div ');
  result = result.replace(/·/g, '\\cdot ');
  result = result.replace(/∴/g, '\\therefore ');
  result = result.replace(/∵/g, '\\because ');
  result = result.replace(/∀/g, '\\forall ');
  result = result.replace(/∃/g, '\\exists ');
  result = result.replace(/∈/g, '\\in ');
  result = result.replace(/∉/g, '\\notin ');
  result = result.replace(/⊂/g, '\\subset ');
  result = result.replace(/⊃/g, '\\supset ');
  result = result.replace(/∪/g, '\\cup ');
  result = result.replace(/∩/g, '\\cap ');
  result = result.replace(/∇/g, '\\nabla ');
  result = result.replace(/∂/g, '\\partial ');
  result = result.replace(/⊥/g, '\\perp ');
  result = result.replace(/∥/g, '\\parallel ');
  result = result.replace(/°/g, '^{\\circ}');
  
  // Convert Unicode Greek letters
  result = result.replace(/α/g, '\\alpha ');
  result = result.replace(/β/g, '\\beta ');
  result = result.replace(/γ/g, '\\gamma ');
  result = result.replace(/δ/g, '\\delta ');
  result = result.replace(/ε/g, '\\epsilon ');
  result = result.replace(/ζ/g, '\\zeta ');
  result = result.replace(/η/g, '\\eta ');
  result = result.replace(/θ/g, '\\theta ');
  result = result.replace(/ι/g, '\\iota ');
  result = result.replace(/κ/g, '\\kappa ');
  result = result.replace(/λ/g, '\\lambda ');
  result = result.replace(/μ/g, '\\mu ');
  result = result.replace(/ν/g, '\\nu ');
  result = result.replace(/ξ/g, '\\xi ');
  result = result.replace(/π/g, '\\pi ');
  result = result.replace(/ρ/g, '\\rho ');
  result = result.replace(/σ/g, '\\sigma ');
  result = result.replace(/τ/g, '\\tau ');
  result = result.replace(/υ/g, '\\upsilon ');
  result = result.replace(/φ/g, '\\phi ');
  result = result.replace(/χ/g, '\\chi ');
  result = result.replace(/ψ/g, '\\psi ');
  result = result.replace(/ω/g, '\\omega ');
  result = result.replace(/Γ/g, '\\Gamma ');
  result = result.replace(/Δ/g, '\\Delta ');
  result = result.replace(/Θ/g, '\\Theta ');
  result = result.replace(/Λ/g, '\\Lambda ');
  result = result.replace(/Ξ/g, '\\Xi ');
  result = result.replace(/Π/g, '\\Pi ');
  result = result.replace(/Σ/g, '\\Sigma ');
  result = result.replace(/Φ/g, '\\Phi ');
  result = result.replace(/Ψ/g, '\\Psi ');
  result = result.replace(/Ω/g, '\\Omega ');
  
  // Skip additional conversions if already has LaTeX commands
  if (isAlreadyLatex(text)) {
    return result;
  }
  
  // Convert text Greek letters (without backslash) to proper LaTeX
  result = result.replace(/(?<!\\)\bvarphi\b/g, '\\varphi ');
  result = result.replace(/(?<!\\)\bphi\b/g, '\\phi ');
  result = result.replace(/(?<!\\)\btheta\b/g, '\\theta ');
  result = result.replace(/(?<!\\)\balpha\b/g, '\\alpha ');
  result = result.replace(/(?<!\\)\bbeta\b/g, '\\beta ');
  result = result.replace(/(?<!\\)\bgamma\b/g, '\\gamma ');
  result = result.replace(/(?<!\\)\bdelta\b/g, '\\delta ');
  result = result.replace(/(?<!\\)\bDelta\b/g, '\\Delta ');
  result = result.replace(/(?<!\\)\blambda\b/g, '\\lambda ');
  result = result.replace(/(?<!\\)\bmu\b/g, '\\mu ');
  result = result.replace(/(?<!\\)\bnu\b/g, '\\nu ');
  result = result.replace(/(?<!\\)\bpi\b/g, '\\pi ');
  result = result.replace(/(?<!\\)\bPi\b/g, '\\Pi ');
  result = result.replace(/(?<!\\)\brho\b/g, '\\rho ');
  result = result.replace(/(?<!\\)\bsigma\b/g, '\\sigma ');
  result = result.replace(/(?<!\\)\bSigma\b/g, '\\Sigma ');
  result = result.replace(/(?<!\\)\btau\b/g, '\\tau ');
  result = result.replace(/(?<!\\)\bomega\b/g, '\\omega ');
  result = result.replace(/(?<!\\)\bOmega\b/g, '\\Omega ');
  result = result.replace(/(?<!\\)\bepsilon\b/g, '\\epsilon ');
  result = result.replace(/(?<!\\)\bvarepsilon\b/g, '\\varepsilon ');
  result = result.replace(/(?<!\\)\beta\b/g, '\\eta ');
  result = result.replace(/(?<!\\)\bkappa\b/g, '\\kappa ');
  result = result.replace(/(?<!\\)\bchi\b/g, '\\chi ');
  result = result.replace(/(?<!\\)\bpsi\b/g, '\\psi ');
  result = result.replace(/(?<!\\)\bPsi\b/g, '\\Psi ');
  result = result.replace(/(?<!\\)\bxi\b/g, '\\xi ');
  result = result.replace(/(?<!\\)\bzeta\b/g, '\\zeta ');
  result = result.replace(/(?<!\\)\binfty\b/g, '\\infty ');
  
  // Convert arrow words to LaTeX
  result = result.replace(/(?<!\\)\brightarrow\b/g, '\\rightarrow ');
  result = result.replace(/(?<!\\)\bleftarrow\b/g, '\\leftarrow ');
  result = result.replace(/(?<!\\)\bto\b/g, '\\to ');
  result = result.replace(/(?<!\\)\btherefore\b/g, '\\therefore ');
  result = result.replace(/(?<!\\)\bnabla\b/g, '\\nabla ');
  result = result.replace(/(?<!\\)\bvec\b/g, '\\vec');
  
  // Convert common patterns to proper LaTeX
  // x^2 -> x^{2}, x^(n+1) -> x^{n+1}
  result = result.replace(/\^(\d+)/g, '^{$1}');
  result = result.replace(/\^\(([^)]+)\)/g, '^{$1}');
  result = result.replace(/\^([a-zA-Z])(?![a-zA-Z{])/g, '^{$1}');
  
  // Handle negative exponents like ^(-1) -> ^{-1}
  result = result.replace(/\^\(-([^)]+)\)/g, '^{-$1}');
  
  // x_1 -> x_{1}, a_n -> a_{n}
  result = result.replace(/_(\d+)/g, '_{$1}');
  result = result.replace(/_\(([^)]+)\)/g, '_{$1}');
  result = result.replace(/_([a-zA-Z])(?![a-zA-Z{])/g, '_{$1}');
  
  // Plain function names to LaTeX (only if not already escaped)
  result = result.replace(/(?<!\\)\bln\b/g, '\\ln ');
  result = result.replace(/(?<!\\)\blog\b/g, '\\log ');
  result = result.replace(/(?<!\\)\bsin\b/g, '\\sin ');
  result = result.replace(/(?<!\\)\bcos\b/g, '\\cos ');
  result = result.replace(/(?<!\\)\btan\b/g, '\\tan ');
  result = result.replace(/(?<!\\)\bcot\b/g, '\\cot ');
  result = result.replace(/(?<!\\)\bsec\b/g, '\\sec ');
  result = result.replace(/(?<!\\)\bcsc\b/g, '\\csc ');
  result = result.replace(/(?<!\\)\bcosec\b/g, '\\csc ');
  result = result.replace(/(?<!\\)\blim\b/g, '\\lim');
  result = result.replace(/(?<!\\)\bsqrt\b/g, '\\sqrt');
  result = result.replace(/(?<!\\)\bsum\b/g, '\\sum');
  result = result.replace(/(?<!\\)\bprod\b/g, '\\prod');
  result = result.replace(/(?<!\\)\bint\b/g, '\\int');
  result = result.replace(/(?<!\\)\barc\b/g, '\\arc');
  
  // Common math operators
  result = result.replace(/(?<!\\)\btimes\b/g, '\\times ');
  result = result.replace(/(?<!\\)\bdiv\b/g, '\\div ');
  result = result.replace(/(?<!\\)\bpm\b/g, '\\pm ');
  result = result.replace(/(?<!\\)\bmp\b/g, '\\mp ');
  result = result.replace(/(?<!\\)\bcdot\b/g, '\\cdot ');
  result = result.replace(/(?<!\\)\bneq\b/g, '\\neq ');
  result = result.replace(/(?<!\\)\bleq\b/g, '\\leq ');
  result = result.replace(/(?<!\\)\bgeq\b/g, '\\geq ');
  result = result.replace(/(?<!\\)\bapprox\b/g, '\\approx ');
  result = result.replace(/(?<!\\)\bpropto\b/g, '\\propto ');
  
  // Clean up multiple spaces
  result = result.replace(/\s+/g, ' ').trim();
  
  return result;
};

// Parse text and split into math and non-math segments
const parseText = (text: string): { type: 'text' | 'html' | 'math' | 'block-math'; content: string }[] => {
  const segments: { type: 'text' | 'html' | 'math' | 'block-math'; content: string }[] = [];
  
  // Regex to find all LaTeX delimiters: $$...$$, $...$, \(...\), \[...\]
  // Handle both single $ and double $$
  const mathRegex = /(\$\$[\s\S]*?\$\$|\$(?!\$)[^\$\n]*?\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g;
  
  let lastIndex = 0;
  let match;
  
  while ((match = mathRegex.exec(text)) !== null) {
    // Add text before match
    if (match.index > lastIndex) {
      const beforeText = text.slice(lastIndex, match.index);
      if (beforeText.trim()) {
        // Check if it contains HTML tags
        if (containsHtmlTags(beforeText)) {
          segments.push({ type: 'html', content: beforeText });
        } else {
          segments.push({ type: 'text', content: beforeText });
        }
      }
    }
    
    // Extract math content and determine type
    let mathContent = match[0];
    let isBlock = false;
    
    // Remove delimiters
    if (mathContent.startsWith('$$') && mathContent.endsWith('$$')) {
      mathContent = mathContent.slice(2, -2);
      isBlock = true;
    } else if (mathContent.startsWith('$') && mathContent.endsWith('$')) {
      mathContent = mathContent.slice(1, -1);
    } else if (mathContent.startsWith('\\(') && mathContent.endsWith('\\)')) {
      mathContent = mathContent.slice(2, -2);
    } else if (mathContent.startsWith('\\[') && mathContent.endsWith('\\]')) {
      mathContent = mathContent.slice(2, -2);
      isBlock = true;
    }
    
    segments.push({ 
      type: isBlock ? 'block-math' : 'math', 
      content: mathContent.trim() 
    });
    lastIndex = match.index + match[0].length;
  }
  
  // Add remaining text
  if (lastIndex < text.length) {
    const remaining = text.slice(lastIndex);
    if (remaining.trim()) {
      // Check for HTML first
      if (containsHtmlTags(remaining)) {
        segments.push({ type: 'html', content: remaining });
      } else if (/[\^_]|\\[a-z]+|vec[A-Za-z]|hat[ijknr]|xx|\d+[a-z]+|[a-z]+\d+/i.test(remaining)) {
        // Check if remaining contains math-like content that needs conversion
        // Including: ^, _, LaTeX commands, vectors (vecA), unit vectors (hati), cross product (xx), coefficients (3x, x2)
        segments.push({ type: 'math', content: convertSimpleToLatex(remaining) });
      } else {
        segments.push({ type: 'text', content: remaining });
      }
    }
  }
  
  // If no segments were created, check if entire text is math or HTML
  if (segments.length === 0 && text.trim()) {
    if (containsHtmlTags(text)) {
      return [{ type: 'html', content: text }];
    }
    // Check for LaTeX, math operators, or vector notation
    if (isAlreadyLatex(text) || /[\^_]|vec[A-Za-z]|hat[ijknr]|xx/.test(text)) {
      return [{ type: 'math', content: convertSimpleToLatex(text) }];
    }
    return [{ type: 'text', content: text }];
  }
  
  return segments;
};

const MathText: React.FC<MathTextProps> = ({ text, className = '', block = false }) => {
  const normalizedText = useMemo(() => {
    if (text === null || text === undefined) return '';
    if (typeof text === 'string') return text;
    if (Array.isArray(text)) {
      // e.g. options stored as string[]
      return text.map((v) => (v === null || v === undefined ? '' : String(v))).join(' ');
    }
    // numbers/booleans/objects
    try {
      return String(text);
    } catch {
      return '';
    }
  }, [text]);

  // Check if original text has mathy class - should be treated as math
  const isMathyContent = useMemo(() => hasMathyClass(normalizedText || ''), [normalizedText]);
  
  // Pre-process text to strip outer wrapper tags and clean up
  const cleanedText = useMemo(() => {
    if (!normalizedText) return '';
    let cleaned = stripOuterWrapper(normalizedText);
    // Also handle escaped quotes in class attributes
    cleaned = cleaned.replace(/class=""/g, 'class="').replace(/""/g, '"');
    return cleaned;
  }, [normalizedText]);
  
  // If content was wrapped in mathy class, convert it to LaTeX and treat as math
  const processedText = useMemo(() => {
    if (isMathyContent && cleanedText) {
      return convertSimpleToLatex(cleanedText);
    }
    return cleanedText;
  }, [isMathyContent, cleanedText]);
  
  // If mathy content, render directly as math
  const segments = useMemo(() => {
    if (isMathyContent && processedText) {
      return [{ type: 'math' as const, content: processedText }];
    }
    return parseText(cleanedText || '');
  }, [isMathyContent, processedText, cleanedText]);
  
  if (!normalizedText || !cleanedText) return null;
  
  // Wrapper style for overflow control
  const wrapperStyle: React.CSSProperties = {
    overflowWrap: 'anywhere',
    wordBreak: 'break-word',
    display: 'block',
    maxWidth: '100%',
  };

  // If there's only one segment, render it based on its type
  if (segments.length === 1) {
    const segment = segments[0];
    
    if (segment.type === 'html') {
      return (
        <span 
          className={className}
          style={wrapperStyle}
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(segment.content) }}
        />
      );
    }
    
    if (segment.type === 'math' || segment.type === 'block-math') {
      try {
        const isBlockMath = segment.type === 'block-math' || block;
        return isBlockMath ? (
          <div style={{ ...wrapperStyle, overflow: 'auto' }}>
            <BlockMath math={segment.content} />
          </div>
        ) : (
          <span className={className} style={wrapperStyle}>
            <InlineMath math={segment.content} />
          </span>
        );
      } catch (error) {
        // If KaTeX fails, render as plain text or HTML
        console.warn('KaTeX render error:', error);
        if (containsHtmlTags(normalizedText)) {
          return (
            <span 
              className={className}
              style={wrapperStyle}
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(normalizedText) }}
            />
          );
        }
        return <span className={className} style={wrapperStyle}>{normalizedText}</span>;
      }
    }
    return <span className={className} style={wrapperStyle}>{segment.content}</span>;
  }
  
  // Mixed content - render each segment
  return (
    <span className={className} style={wrapperStyle}>
      {segments.map((segment, index) => {
        if (segment.type === 'html') {
          return (
            <span 
              key={index}
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(segment.content) }}
            />
          );
        }
        if (segment.type === 'math') {
          try {
            return <InlineMath key={index} math={segment.content} />;
          } catch {
            if (containsHtmlTags(segment.content)) {
              return (
                <span 
                  key={index}
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(segment.content) }}
                />
              );
            }
            return <span key={index}>{segment.content}</span>;
          }
        }
        if (segment.type === 'block-math') {
          try {
            return <BlockMath key={index} math={segment.content} />;
          } catch {
            return <span key={index}>{segment.content}</span>;
          }
        }
        return <span key={index}>{segment.content}</span>;
      })}
    </span>
  );
};

export default MathText;