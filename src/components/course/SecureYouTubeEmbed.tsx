import { useState, useEffect, useRef, useCallback } from "react";
import { Play } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import CustomYouTubePlayer from "./CustomYouTubePlayer";

/**
 * SecureYouTubeEmbed - Production-ready secure YouTube player
 * 
 * SECURITY FEATURES:
 * 1. Dynamic player injection (only after auth)
 * 2. Custom controls (controls: 0 hides ALL YouTube UI)
 * 3. Right-click protection
 * 4. No direct URL exposure in HTML
 * 
 * USES CustomYouTubePlayer which:
 * - Hides ALL YouTube native UI (title, copy link, more videos, etc.)
 * - Provides custom play/pause, seek, volume, fullscreen controls
 * - Auto-hide controls after 3 seconds
 * - Keyboard shortcuts (space, arrows, m, f)
 */

interface SecureYouTubeEmbedProps {
  videoUrl: string;
  title?: string;
  className?: string;
  requireAuth?: boolean;
}

// Parse YouTube URL or full embed code to extract video ID
const parseYouTubeInput = (input: string): string | null => {
  if (!input) return null;
  
  // Check if it's an iframe embed code - extract src URL
  const iframeSrcMatch = input.match(/src=["']([^"']+)["']/);
  if (iframeSrcMatch) {
    const srcUrl = iframeSrcMatch[1];
    const idMatch = srcUrl.match(/embed\/([a-zA-Z0-9_-]{11})/);
    return idMatch ? idMatch[1] : null;
  }
  
  // Standard URL patterns
  const patterns = [
    /(?:youtube-nocookie\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/, // Direct video ID
  ];

  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match) return match[1];
  }
  
  return null;
};

const SecureYouTubeEmbed = ({ 
  videoUrl, 
  title = "ভিডিও", 
  className = "",
  requireAuth = true 
}: SecureYouTubeEmbedProps) => {
  const { user, loading } = useAuth();
  const [showPlayer, setShowPlayer] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const previousVideoIdRef = useRef<string | null>(null);
  
  const videoId = parseYouTubeInput(videoUrl);

  // Reset player state when video changes
  useEffect(() => {
    if (videoId !== previousVideoIdRef.current) {
      setShowPlayer(false);
      previousVideoIdRef.current = videoId;
    }
  }, [videoId]);

  // Block all context menu events on the container
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    return false;
  }, []);

  const handlePlay = useCallback(() => {
    if (!videoId) return;
    
    // Check auth if required
    if (requireAuth && !user) {
      console.warn("Authentication required to play video");
      return;
    }

    setShowPlayer(true);
  }, [videoId, requireAuth, user]);

  // If auth is required but user not loaded yet, show loading
  if (requireAuth && loading) {
    return (
      <div className={`relative overflow-hidden rounded-xl bg-muted animate-pulse ${className}`}>
        <div className="aspect-video" />
      </div>
    );
  }

  // If auth is required but user not logged in, show message
  if (requireAuth && !user) {
    return (
      <div className={`relative overflow-hidden rounded-xl bg-muted ${className}`}>
        <div className="aspect-video flex items-center justify-center">
          <p className="text-muted-foreground text-center px-4">
            এই ভিডিও দেখতে লগইন করুন
          </p>
        </div>
      </div>
    );
  }

  if (!videoId) {
    return null;
  }

  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  const thumbnailFallback = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

  return (
    <div 
      ref={containerRef}
      data-video-container
      className={`relative overflow-hidden rounded-xl select-none ${className}`}
      onContextMenu={handleContextMenu}
      onDragStart={(e) => e.preventDefault()}
      style={{ 
        userSelect: 'none',
        WebkitUserSelect: 'none',
        MozUserSelect: 'none',
        msUserSelect: 'none',
      }}
    >
      {!showPlayer ? (
        // Thumbnail view with play button
        <button
          type="button"
          className="relative aspect-video cursor-pointer group w-full text-left"
          onClick={handlePlay}
          onContextMenu={handleContextMenu}
          aria-label={`Play ${title}`}
        >
          {/* Thumbnail with fallback */}
          <img
            src={thumbnailUrl}
            alt=""
            className="w-full h-full object-cover pointer-events-none"
            onError={(e) => {
              e.currentTarget.src = thumbnailFallback;
            }}
            draggable={false}
          />
          
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent pointer-events-none" />
          
          {/* Play button */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-primary/30 animate-ping" />
              <div className="relative w-16 h-16 md:w-20 md:h-20 rounded-full bg-primary/90 backdrop-blur-sm flex items-center justify-center group-hover:bg-primary group-hover:scale-110 transition-all duration-300 shadow-2xl shadow-primary/40">
                <Play className="w-7 h-7 md:w-8 md:h-8 text-white ml-1" fill="white" />
              </div>
            </div>
          </div>

          {/* Video title overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-4 pointer-events-none">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-lg bg-destructive/90 flex items-center justify-center">
                <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                </svg>
              </div>
              <div className="text-white">
                <p className="text-xs opacity-80">ভিডিও দেখুন</p>
                <p className="font-medium text-sm line-clamp-1">{title}</p>
              </div>
            </div>
          </div>
        </button>
      ) : (
        // Custom YouTube Player with hidden native UI
        <CustomYouTubePlayer
          videoId={videoId}
          autoPlay={true}
          className="w-full"
        />
      )}
      
      {/* CSS to prevent drag */}
      <style>{`
        [data-video-container] img {
          -webkit-user-drag: none;
          -khtml-user-drag: none;
          -moz-user-drag: none;
          -o-user-drag: none;
          user-drag: none;
        }
      `}</style>
    </div>
  );
};

export default SecureYouTubeEmbed;
