import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Sliders, Sparkles } from 'lucide-react';
import { DEFAULT_REEL_PROJECT, TOTAL_DURATION } from '../data/storyboardData';
import type { JodoCoAsset } from '../project-engine/types';
import type { PlaybackState, ReelProject, SceneInfo } from '../types';
import { Choice, PageHeader } from '../ui/kit';
import { audioEngine } from '../utils/audioEngine';
import { BrandGuideView } from './BrandGuideView';
import { ReelPlayer } from './ReelPlayer';
import { StoryboardView } from './StoryboardView';
import { TimelineControls } from './TimelineControls';

interface Props {
  project: ReelProject;
  topic: string;
  assets: JodoCoAsset[];
  onUpdate: (project: ReelProject) => void;
  onAddAsset: (asset: JodoCoAsset) => void;
  onApproveAsset: (id: string) => void;
  onRejectAsset: (id: string) => void;
  onOpenReels: () => void;
}

/** The first reel maker. New reels are made in the Reel Studio. */
export const ClassicReel: React.FC<Props> = ({ project, topic, assets, onUpdate, onAddAsset, onApproveAsset, onRejectAsset, onOpenReels }) => {
  const [reelSubView, setReelSubView] = useState<'player' | 'storyboard' | 'brand'>('player');

  // Playback state for active Reel
  const [playback, setPlayback] = useState<PlaybackState>({
    currentTime: 0,
    duration: project.duration || TOTAL_DURATION,
    isPlaying: false,
    playbackRate: 1.0,
    isLooping: true,
    bgmVolume: 0.45,
    bgmEnabled: true,
    voiceVolume: 0.95,
    voiceEnabled: true,
    sfxEnabled: true,
    showInstagramOverlay: true,
    showSafeArea: false,
    showCaptions: true,
  });

  // Sync playback duration when project duration updates
  useEffect(() => {
    if (project.duration && project.duration !== playback.duration) {
      setPlayback((prev) => ({
        ...prev,
        duration: project.duration,
      }));
    }
  }, [project.duration]);

  const prevSceneIdRef = useRef<number>(1);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number | null>(null);

  // Active scene calculation from the single source of truth
  const currentScene =
    project.scenes.find((s) => playback.currentTime >= s.startTime && playback.currentTime < s.endTime) ||
    project.scenes[project.scenes.length - 1] ||
    DEFAULT_REEL_PROJECT.scenes[0];

  const handleUpdateScene = (updatedScene: SceneInfo) => {
    onUpdate({
      ...project,
      version: (project.version || 1) + 1,
      scenes: project.scenes.map((s) => (s.id === updatedScene.id ? updatedScene : s)),
    });
  };

  const handleResetProject = () => {
    onUpdate({
      ...DEFAULT_REEL_PROJECT,
      version: (project.version || 1) + 1,
    });
  };

  // --- PLAYBACK CLOCK ENGINE ---
  useEffect(() => {
    if (!playback.isPlaying) {
      lastTimestampRef.current = null;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      return;
    }

    const step = (timestamp: number) => {
      if (lastTimestampRef.current === null) {
        lastTimestampRef.current = timestamp;
      }

      const delta = (timestamp - lastTimestampRef.current) / 1000;
      lastTimestampRef.current = timestamp;

      setPlayback((prev) => {
        let nextTime = prev.currentTime + delta * prev.playbackRate;

        // End of video reached
        if (nextTime >= prev.duration) {
          if (prev.isLooping) {
            nextTime = 0;
            audioEngine.resetVoiceTrack();
          } else {
            nextTime = prev.duration;
            audioEngine.stopBgm();
            return { ...prev, currentTime: nextTime, isPlaying: false };
          }
        }

        return { ...prev, currentTime: nextTime };
      });

      animationFrameRef.current = requestAnimationFrame(step);
    };

    animationFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [playback.isPlaying, playback.playbackRate, playback.isLooping]);

  // --- AUDIO & SCENE CHANGE DETECTION ---
  useEffect(() => {
    if (playback.isPlaying && playback.bgmEnabled) {
      audioEngine.startBgm();
    } else {
      audioEngine.stopBgm();
    }
  }, [playback.isPlaying, playback.bgmEnabled]);

  useEffect(() => {
    audioEngine.setBgmVolume(playback.bgmEnabled ? playback.bgmVolume : 0);
  }, [playback.bgmVolume, playback.bgmEnabled]);

  useEffect(() => {
    audioEngine.setVoiceVolume(playback.voiceEnabled ? playback.voiceVolume : 0);
  }, [playback.voiceVolume, playback.voiceEnabled]);

  useEffect(() => {
    audioEngine.setSfxVolume(playback.sfxEnabled ? 0.7 : 0);
  }, [playback.sfxEnabled]);

  // Trigger Voiceover & SFX on Scene Entry
  useEffect(() => {
    if (!currentScene) return;
    const sceneId = currentScene.id;
    if (playback.isPlaying && sceneId !== prevSceneIdRef.current) {
      prevSceneIdRef.current = sceneId;

      // Play transition SFX
      if (playback.sfxEnabled) {
        if (sceneId === 7) {
          audioEngine.playSuccessDing();
          // Trigger subtle festive confetti on final frame
          confetti({
            particleCount: 35,
            spread: 60,
            origin: { y: 0.6 },
            colors: ['#FF8C73', '#B8A7EA', '#8FE3C0', '#FAF7F2'],
          });
        } else if (sceneId === 3 || sceneId === 6) {
          audioEngine.playSparkle();
        } else {
          audioEngine.playPop();
        }
      }

      // Voiceover Speech
      if (playback.voiceEnabled) {
        audioEngine.speakScene(sceneId, currentScene.voiceover, playback.voiceEnabled);
      }
    }
  }, [currentScene?.id, playback.isPlaying, playback.voiceEnabled, playback.sfxEnabled]);

  // Handlers
  const handleTogglePlay = () => {
    setPlayback((prev) => {
      const willPlay = !prev.isPlaying;
      if (willPlay && prev.currentTime >= prev.duration - 0.1) {
        audioEngine.resetVoiceTrack();
        return { ...prev, currentTime: 0, isPlaying: true };
      }
      return { ...prev, isPlaying: willPlay };
    });
  };

  const handleSeek = (time: number) => {
    audioEngine.resetVoiceTrack();
    setPlayback((prev) => ({ ...prev, currentTime: time }));
  };

  const handleReset = () => {
    audioEngine.resetVoiceTrack();
    setPlayback((prev) => ({ ...prev, currentTime: 0 }));
  };

  // Nothing should keep playing after leaving this page.
  useEffect(() => () => {
    audioEngine.stopBgm();
    audioEngine.resetVoiceTrack();
  }, []);

  return (
    <div>
      <PageHeader title="Classic reel">
        <Choice name="classic-view" value={reelSubView} onChange={setReelSubView} options={[{ id: 'player', label: 'Player' }, { id: 'storyboard', label: 'Storyboard' }, { id: 'brand', label: 'Brand specs' }]} />
      </PageHeader>
            {/* Reel Subview: Player Mode */}
            {reelSubView === 'player' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                {/* Left Column: 9:16 Vertical Reel Player */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center">
                  <ReelPlayer
                    project={project}
                    currentTime={playback.currentTime}
                    isPlaying={playback.isPlaying}
                    onTogglePlay={handleTogglePlay}
                    showInstagramOverlay={playback.showInstagramOverlay}
                    showSafeArea={playback.showSafeArea}
                    showCaptions={playback.showCaptions}
                    isMuted={!playback.bgmEnabled && !playback.voiceEnabled}
                    onToggleMute={() => {
                      setPlayback((prev) => ({
                        ...prev,
                        bgmEnabled: !prev.bgmEnabled,
                        voiceEnabled: !prev.voiceEnabled,
                      }));
                    }}
                  />
                </div>

                {/* Right Column: Timeline Controls & Scene Inspector */}
                <div className="lg:col-span-7 flex flex-col space-y-4">
                  {/* Studio Header Quick Info */}
                  <div className="bg-white border border-line p-4 rounded-2xl shadow-sm flex items-center justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-coral-soft/30 text-ink text-xs font-bold mb-1">
                        <Sparkles className="w-3 h-3 text-coral-ink" />
                        9:16 Vertical Master
                      </div>
                      <h2 className="text-base font-extrabold text-ink font-heading">
                        {project.title}
                      </h2>
                      <p className="text-xs text-ink/70 mt-0.5">
                        {project.scenes.length} synced scenes • {project.duration || 25}s total duration
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setReelSubView('storyboard')}
                        className="px-3 py-1.5 rounded-xl bg-lilac-soft hover:bg-lilac-soft border border-line text-xs font-bold text-ink transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>Edit Script</span>
                      </button>
                      <button
                        onClick={() => onOpenReels()}
                        className="px-3 py-1.5 rounded-xl bg-ink hover:bg-ink-soft text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <span>Open Reels</span>
                      </button>
                    </div>
                  </div>

                  {/* Master Interactive Timeline Scrubber & Audio Controls */}
                  <TimelineControls
                    currentTime={playback.currentTime}
                    duration={playback.duration}
                    isPlaying={playback.isPlaying}
                    onTogglePlay={handleTogglePlay}
                    onSeek={handleSeek}
                    onReset={handleReset}
                    playbackRate={playback.playbackRate}
                    onChangePlaybackRate={(rate) =>
                      setPlayback((prev) => ({ ...prev, playbackRate: rate }))
                    }
                    isLooping={playback.isLooping}
                    onToggleLoop={() =>
                      setPlayback((prev) => ({ ...prev, isLooping: !prev.isLooping }))
                    }
                    bgmVolume={playback.bgmVolume}
                    bgmEnabled={playback.bgmEnabled}
                    onChangeBgmVolume={(vol) =>
                      setPlayback((prev) => ({ ...prev, bgmVolume: vol }))
                    }
                    onToggleBgm={() =>
                      setPlayback((prev) => ({ ...prev, bgmEnabled: !prev.bgmEnabled }))
                    }
                    voiceVolume={playback.voiceVolume}
                    voiceEnabled={playback.voiceEnabled}
                    onChangeVoiceVolume={(vol) =>
                      setPlayback((prev) => ({ ...prev, voiceVolume: vol }))
                    }
                    onToggleVoice={() =>
                      setPlayback((prev) => ({ ...prev, voiceEnabled: !prev.voiceEnabled }))
                    }
                    sfxEnabled={playback.sfxEnabled}
                    onToggleSfx={() =>
                      setPlayback((prev) => ({ ...prev, sfxEnabled: !prev.sfxEnabled }))
                    }
                    showInstagramOverlay={playback.showInstagramOverlay}
                    onToggleInstagramOverlay={() =>
                      setPlayback((prev) => ({
                        ...prev,
                        showInstagramOverlay: !prev.showInstagramOverlay,
                      }))
                    }
                    showSafeArea={playback.showSafeArea}
                    onToggleSafeArea={() =>
                      setPlayback((prev) => ({ ...prev, showSafeArea: !prev.showSafeArea }))
                    }
                    showCaptions={playback.showCaptions}
                    onToggleCaptions={() =>
                      setPlayback((prev) => ({ ...prev, showCaptions: !prev.showCaptions }))
                    }
                  />

                  {/* Live Scene Delivery Card */}
                  <div className="bg-white border border-line p-4 rounded-2xl shadow-sm space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-coral-ink">
                        Current Scene Breakdown (Scene {currentScene.id} of {project.scenes.length})
                      </span>
                      <span className="font-mono text-ink/70">
                        Timestamp: {currentScene.startTime}s - {currentScene.endTime}s
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-ink">{currentScene.name}</h3>
                    <div className="p-3 rounded-xl bg-wash border border-line text-xs text-ink">
                      <span className="text-ink font-bold block mb-1">Voiceover Script:</span>
                      <p className="italic font-medium text-ink/85">"{currentScene.voiceover}"</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Reel Subview: Storyboard Editor Mode */}
            {reelSubView === 'storyboard' && (
              <StoryboardView
                project={project}
                currentTime={playback.currentTime}
                topic={topic}
                projectAssets={assets}
                onSelectScene={(startTime) => {
                  handleSeek(startTime);
                  setReelSubView('player');
                  setPlayback((prev) => ({ ...prev, isPlaying: true }));
                }}
                onUpdateScene={handleUpdateScene}
                onResetProject={handleResetProject}
                onAddAsset={onAddAsset}
                onApproveAsset={onApproveAsset}
                onRejectAsset={onRejectAsset}
              />
            )}

            {/* Reel Subview: Brand Specs Mode */}
            {reelSubView === 'brand' && <BrandGuideView />}
    </div>
  );
};
