import { useState, useEffect, useRef, useCallback } from "react";
import { Play, Pause, Volume2, VolumeX, Maximize, Minimize, RotateCcw, RotateCw, Loader2 } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

// YouTube IFrame API types
declare global {
  interface Window {
    YT: {
      Player: new (
        elementId: string | HTMLElement,
        options: YTPlayerOptions
      ) => YTPlayer;
      PlayerState: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady: () => void;
  }
}

interface YTPlayerOptions {
  videoId: string;
  playerVars?: {
    autoplay?: number;
    controls?: number;
    modestbranding?: number;
    rel?: number;
    showinfo?: number;
    fs?: number;
    iv_load_policy?: number;
    disablekb?: number;
    playsinline?: number;
    origin?: string;
    loop?: number;
    playlist?: string;
  };
  events?: {
    onReady?: (event: { target: YTPlayer }) => void;
    onStateChange?: (event: { data: number; target: YTPlayer }) => void;
    onError?: (event: { data: number }) => void;
  };
}

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  getDuration: () => number;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface CustomYouTubePlayerProps {
  videoId: string;
  className?: string;
  autoPlay?: boolean;
  onPlay?: () => void;
}

// Load YouTube IFrame API
const loadYouTubeAPI = (): Promise<void> => {
  return new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve();
      return;
    }

    const existingScript = document.getElementById("youtube-iframe-api");
    if (existingScript) {
      // Wait for existing script to load
      const checkReady = setInterval(() => {
        if (window.YT && window.YT.Player) {
          clearInterval(checkReady);
          resolve();
        }
      }, 100);
      return;
    }

    const script = document.createElement("script");
    script.id = "youtube-iframe-api";
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;

    window.onYouTubeIframeAPIReady = () => {
      resolve();
    };

    document.body.appendChild(script);
  });
};

// Format time as MM:SS
const formatTime = (seconds: number): string => {
  if (isNaN(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

const CustomYouTubePlayer = ({
  videoId,
  className = "",
  autoPlay = false,
  onPlay,
}: CustomYouTubePlayerProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const playerElementRef = useRef<HTMLDivElement>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [isAPIReady, setIsAPIReady] = useState(false);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isSeeking, setIsSeeking] = useState(false);

  // Load YouTube API on mount
  useEffect(() => {
    loadYouTubeAPI().then(() => setIsAPIReady(true));
  }, []);

  // Initialize player when API is ready
  useEffect(() => {
    if (!isAPIReady || !playerElementRef.current || !videoId) return;

    // Destroy existing player
    if (playerRef.current) {
      playerRef.current.destroy();
      playerRef.current = null;
    }

    const player = new window.YT.Player(playerElementRef.current, {
      videoId,
      playerVars: {
        autoplay: autoPlay ? 1 : 0,
        controls: 0,
        modestbranding: 1,
        rel: 0,
        showinfo: 0,
        fs: 0,
        iv_load_policy: 3,
        disablekb: 1,
        playsinline: 1,
        origin: window.location.origin,
        // Prevent end screen suggestions by looping
        loop: 1,
        playlist: videoId,
      },
      events: {
        onReady: (event) => {
          playerRef.current = event.target;
          setIsPlayerReady(true);
          setDuration(event.target.getDuration());
          setVolume(event.target.getVolume());
          setIsMuted(event.target.isMuted());
        },
        onStateChange: (event) => {
          const state = event.data;
          setIsPlaying(state === window.YT.PlayerState.PLAYING);
          setIsBuffering(state === window.YT.PlayerState.BUFFERING);
          
          if (state === window.YT.PlayerState.PLAYING) {
            setDuration(event.target.getDuration());
          }
        },
        onError: (event) => {
          console.error("YouTube Player Error:", event.data);
        },
      },
    });

    return () => {
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [isAPIReady, videoId, autoPlay]);

  // Progress tracking
  useEffect(() => {
    if (isPlaying && !isSeeking) {
      progressIntervalRef.current = setInterval(() => {
        if (playerRef.current) {
          setCurrentTime(playerRef.current.getCurrentTime());
        }
      }, 250);
    } else {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    }

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, [isPlaying, isSeeking]);

  // Auto-hide controls
  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying) {
      setShowControls(true);
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    }
  }, [isPlaying]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  // Player controls
  const togglePlay = useCallback(() => {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
      onPlay?.();
    }
    resetControlsTimeout();
  }, [isPlaying, onPlay, resetControlsTimeout]);

  const handleSeek = useCallback((value: number[]) => {
    if (!playerRef.current || !duration) return;
    const newTime = (value[0] / 100) * duration;
    playerRef.current.seekTo(newTime, true);
    setCurrentTime(newTime);
    setIsSeeking(false);
    resetControlsTimeout();
  }, [duration, resetControlsTimeout]);

  const handleSeekStart = useCallback(() => {
    setIsSeeking(true);
  }, []);

  const handleSeekChange = useCallback((value: number[]) => {
    if (!duration) return;
    const newTime = (value[0] / 100) * duration;
    setCurrentTime(newTime);
  }, [duration]);

  const skipForward = useCallback(() => {
    if (!playerRef.current) return;
    const newTime = Math.min(currentTime + 10, duration);
    playerRef.current.seekTo(newTime, true);
    setCurrentTime(newTime);
    resetControlsTimeout();
  }, [currentTime, duration, resetControlsTimeout]);

  const skipBackward = useCallback(() => {
    if (!playerRef.current) return;
    const newTime = Math.max(currentTime - 10, 0);
    playerRef.current.seekTo(newTime, true);
    setCurrentTime(newTime);
    resetControlsTimeout();
  }, [currentTime, resetControlsTimeout]);

  const toggleMute = useCallback(() => {
    if (!playerRef.current) return;
    if (isMuted) {
      playerRef.current.unMute();
      setIsMuted(false);
    } else {
      playerRef.current.mute();
      setIsMuted(true);
    }
    resetControlsTimeout();
  }, [isMuted, resetControlsTimeout]);

  const handleVolumeChange = useCallback((value: number[]) => {
    if (!playerRef.current) return;
    const newVolume = value[0];
    playerRef.current.setVolume(newVolume);
    setVolume(newVolume);
    if (newVolume > 0 && isMuted) {
      playerRef.current.unMute();
      setIsMuted(false);
    }
    resetControlsTimeout();
  }, [isMuted, resetControlsTimeout]);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error("Fullscreen error:", error);
    }
    resetControlsTimeout();
  }, [resetControlsTimeout]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isPlayerReady) return;
      
      // Only handle if focus is on the player container
      if (!containerRef.current?.contains(document.activeElement) && 
          document.activeElement !== document.body) return;

      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
          e.preventDefault();
          skipBackward();
          break;
        case "ArrowRight":
          e.preventDefault();
          skipForward();
          break;
        case "m":
          e.preventDefault();
          toggleMute();
          break;
        case "f":
          e.preventDefault();
          toggleFullscreen();
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isPlayerReady, togglePlay, skipBackward, skipForward, toggleMute, toggleFullscreen]);

  // Context menu prevention
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    return false;
  }, []);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative overflow-hidden rounded-xl bg-black select-none group",
        isFullscreen && "rounded-none",
        className
      )}
      onContextMenu={handleContextMenu}
      onMouseMove={resetControlsTimeout}
      onTouchStart={resetControlsTimeout}
      style={{
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      {/* Player Container */}
      <div className="aspect-video relative">
        {/* Loading State */}
        {(!isAPIReady || !isPlayerReady) && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted z-10">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
          </div>
        )}

        {/* YouTube Player Element */}
        <div
          ref={playerElementRef}
          className="absolute inset-0 w-full h-full"
        />

        {/* Buffering Indicator */}
        {isBuffering && isPlayerReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 z-[110] pointer-events-none">
            <Loader2 className="w-12 h-12 text-white animate-spin" />
          </div>
        )}

        {/* Click Overlay - Blocks YouTube UI and handles play/pause */}
        <div
          className={cn(
            "absolute inset-0 z-[100] transition-all duration-200",
            !isPlaying && isPlayerReady ? "bg-black/90" : "bg-transparent"
          )}
          onClick={togglePlay}
          onDoubleClick={toggleFullscreen}
        />

        {/* Center Play Button (when paused) */}
        {!isPlaying && isPlayerReady && !isBuffering && (
          <div
            className="absolute inset-0 flex items-center justify-center z-[110] pointer-events-none"
          >
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-primary/30 animate-ping" />
              <div className="relative w-16 h-16 md:w-20 md:h-20 rounded-full bg-primary/90 backdrop-blur-sm flex items-center justify-center shadow-2xl shadow-primary/40">
                <Play className="w-7 h-7 md:w-8 md:h-8 text-white ml-1" fill="white" />
              </div>
            </div>
          </div>
        )}

        {/* Controls Overlay */}
        <div
          className={cn(
            "absolute bottom-0 left-0 right-0 z-[120] transition-opacity duration-300",
            showControls || !isPlaying ? "opacity-100" : "opacity-0"
          )}
        >
          {/* Gradient Background */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-none" />

          {/* Controls Container */}
          <div className="relative px-3 pb-3 pt-8 md:px-4 md:pb-4 md:pt-12">
            {/* Progress Bar */}
            <div className="mb-2 md:mb-3">
              <Slider
                value={[progressPercent]}
                max={100}
                step={0.1}
                onValueChange={handleSeekChange}
                onValueCommit={handleSeek}
                onPointerDown={handleSeekStart}
                className="cursor-pointer [&_[role=slider]]:h-3 [&_[role=slider]]:w-3 [&_[role=slider]]:border-0 [&_[role=slider]]:bg-white [&_.bg-primary]:bg-primary [&_.bg-secondary]:bg-white/30"
              />
            </div>

            {/* Control Buttons Row */}
            <div className="flex items-center gap-2 md:gap-3">
              {/* Play/Pause */}
              <button
                onClick={togglePlay}
                className="p-1.5 md:p-2 hover:bg-white/20 rounded-full transition-colors"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 md:w-6 md:h-6 text-white" fill="white" />
                ) : (
                  <Play className="w-5 h-5 md:w-6 md:h-6 text-white" fill="white" />
                )}
              </button>

              {/* Skip Backward */}
              <button
                onClick={skipBackward}
                className="p-1.5 md:p-2 hover:bg-white/20 rounded-full transition-colors"
                aria-label="Skip 10 seconds backward"
              >
                <RotateCcw className="w-4 h-4 md:w-5 md:h-5 text-white" />
              </button>

              {/* Skip Forward */}
              <button
                onClick={skipForward}
                className="p-1.5 md:p-2 hover:bg-white/20 rounded-full transition-colors"
                aria-label="Skip 10 seconds forward"
              >
                <RotateCw className="w-4 h-4 md:w-5 md:h-5 text-white" />
              </button>

              {/* Time Display */}
              <div className="text-white text-xs md:text-sm font-medium ml-1">
                {formatTime(currentTime)} / {formatTime(duration)}
              </div>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Volume Control (hidden on mobile) */}
              <div className="hidden md:flex items-center gap-2 group/volume">
                <button
                  onClick={toggleMute}
                  className="p-2 hover:bg-white/20 rounded-full transition-colors"
                  aria-label={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-5 h-5 text-white" />
                  ) : (
                    <Volume2 className="w-5 h-5 text-white" />
                  )}
                </button>
                <div className="w-0 overflow-hidden group-hover/volume:w-20 transition-all duration-200">
                  <Slider
                    value={[isMuted ? 0 : volume]}
                    max={100}
                    step={1}
                    onValueChange={handleVolumeChange}
                    className="cursor-pointer [&_[role=slider]]:h-3 [&_[role=slider]]:w-3 [&_[role=slider]]:border-0 [&_[role=slider]]:bg-white [&_.bg-primary]:bg-white [&_.bg-secondary]:bg-white/30"
                  />
                </div>
              </div>

              {/* Fullscreen */}
              <button
                onClick={toggleFullscreen}
                className="p-1.5 md:p-2 hover:bg-white/20 rounded-full transition-colors"
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize className="w-5 h-5 md:w-6 md:h-6 text-white" />
                ) : (
                  <Maximize className="w-5 h-5 md:w-6 md:h-6 text-white" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomYouTubePlayer;
