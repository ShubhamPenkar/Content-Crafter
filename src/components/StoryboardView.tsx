import React, { useState } from 'react';
import { SceneInfo, ReelProject } from '../types';
import { JodoCoAsset } from '../project-engine/types';
import {
  Play,
  Sparkles,
  MessageSquare,
  Monitor,
  Edit3,
  Check,
  X,
  RotateCcw,
  Video,
  Film,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { SceneVisualGeneratorModal } from './SceneVisualGeneratorModal';

interface StoryboardViewProps {
  project?: ReelProject;
  currentTime: number;
  topic?: string;
  projectAssets?: JodoCoAsset[];
  onSelectScene: (startTime: number) => void;
  onUpdateScene?: (scene: SceneInfo) => void;
  onResetProject?: () => void;
  onAddAsset?: (asset: JodoCoAsset) => void;
  onApproveAsset?: (assetId: string) => void;
  onRejectAsset?: (assetId: string) => void;
}

export const StoryboardView: React.FC<StoryboardViewProps> = ({
  project,
  currentTime,
  topic,
  projectAssets = [],
  onSelectScene,
  onUpdateScene,
  onResetProject,
  onAddAsset,
  onApproveAsset,
  onRejectAsset,
}) => {
  const scenes = project?.scenes || [];
  const [editingScene, setEditingScene] = useState<SceneInfo | null>(null);
  const [editText, setEditText] = useState<string>('');
  const [editVoiceover, setEditVoiceover] = useState<string>('');
  const [editKeyVisual, setEditKeyVisual] = useState<string>('');
  const [visualGeneratorScene, setVisualGeneratorScene] = useState<SceneInfo | null>(null);

  const handleOpenEdit = (scene: SceneInfo) => {
    setEditingScene(scene);
    setEditText(scene.onScreenText.join(' | '));
    setEditVoiceover(scene.voiceover);
    setEditKeyVisual(scene.keyVisual);
  };

  const handleSaveEdit = () => {
    if (!editingScene || !onUpdateScene) return;
    const updated: SceneInfo = {
      ...editingScene,
      onScreenText: editText.split('|').map((s) => s.trim()).filter(Boolean),
      voiceover: editVoiceover.trim(),
      keyVisual: editKeyVisual.trim(),
    };
    onUpdateScene(updated);
    setEditingScene(null);
  };

  const handleAttachVisual = (
    sceneId: number,
    asset: JodoCoAsset,
    videoUrl: string,
    prompt: string
  ) => {
    if (!onUpdateScene) return;
    const target = scenes.find((s) => s.id === sceneId);
    if (!target) return;

    const updated: SceneInfo = {
      ...target,
      videoAssetId: asset.id,
      videoUrl: videoUrl,
      visualPrompt: prompt,
      visualStatus: 'ready',
    };
    onUpdateScene(updated);
  };

  const handleDetachVisual = (sceneId: number) => {
    if (!onUpdateScene) return;
    const target = scenes.find((s) => s.id === sceneId);
    if (!target) return;

    const updated: SceneInfo = {
      ...target,
      videoAssetId: undefined,
      videoUrl: undefined,
      visualStatus: 'idle',
    };
    onUpdateScene(updated);
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-line p-4 rounded-2xl shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-coral-soft/30 text-ink text-xs font-bold mb-1">
            <Sparkles className="w-3 h-3 text-coral-ink" />
            Script Architecture & AI Visuals
          </div>
          <h3 className="text-lg font-bold text-ink flex items-center gap-2 font-heading">
            Complete Storyboard Breakdown & Script
          </h3>
          <p className="text-xs text-ink/70 mt-0.5">
            25-second educational Instagram Reel. Generate AI Visuals with Veo 3.1 or edit narrative beats directly.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {onResetProject && (
            <button
              onClick={onResetProject}
              className="px-2.5 py-1 rounded-lg bg-wash hover:bg-[#F0EAE1] text-ink font-bold border border-line flex items-center gap-1 cursor-pointer transition-colors"
              title="Reset project to default"
            >
              <RotateCcw className="w-3 h-3 text-[#64748B]" />
              Reset
            </button>
          )}
          <span className="px-2.5 py-1 rounded-lg bg-coral-soft/30 text-ink font-bold border border-coral-soft/50">
            7 Sequential Beats
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-mint-soft text-ink font-bold border border-mint">
            Veo 3.1 Ready
          </span>
        </div>
      </div>

      {/* Edit Scene Modal */}
      {editingScene && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-lg border border-line space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span
                  className="w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs text-ink"
                  style={{ backgroundColor: editingScene.colorTheme.accent }}
                >
                  0{editingScene.id}
                </span>
                <h4 className="font-bold text-ink font-heading">
                  Edit Scene {editingScene.id}: {editingScene.name}
                </h4>
              </div>
              <button
                onClick={() => setEditingScene(null)}
                className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-ink mb-1">
                  On-Screen Typography (separate phrases with |)
                </label>
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-line p-2.5 text-xs text-ink focus:border-coral focus:ring-1 focus:ring-coral outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-ink mb-1">
                  Voiceover Delivery
                </label>
                <textarea
                  value={editVoiceover}
                  onChange={(e) => setEditVoiceover(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-line p-2.5 text-xs text-ink focus:border-coral focus:ring-1 focus:ring-coral outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-ink mb-1">
                  Key Visual Direction
                </label>
                <textarea
                  value={editKeyVisual}
                  onChange={(e) => setEditKeyVisual(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-line p-2.5 text-xs text-ink focus:border-coral focus:ring-1 focus:ring-coral outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-line">
              <button
                onClick={() => {
                  setEditingScene(null);
                  setVisualGeneratorScene(editingScene);
                }}
                className="px-3 py-1.5 rounded-xl border border-mint bg-mint/15 text-ink text-xs font-bold flex items-center gap-1.5 hover:bg-mint/25 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-coral-ink" />
                <span>Open AI Visual Generator</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setEditingScene(null)}
                  className="px-3.5 py-1.5 rounded-xl border border-line text-ink/70 text-xs font-bold hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="px-4 py-2 rounded-xl bg-ink hover:bg-[#253A5E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Check className="w-3.5 h-3.5 text-mint" />
                  Save & Update Reel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Veo AI Visual Generator Modal */}
      {visualGeneratorScene && (
        <SceneVisualGeneratorModal
          scene={visualGeneratorScene}
          topic={topic}
          isOpen={Boolean(visualGeneratorScene)}
          onClose={() => setVisualGeneratorScene(null)}
          onAttachVisual={handleAttachVisual}
          onDetachVisual={handleDetachVisual}
          onAddAsset={onAddAsset}
          projectAssets={projectAssets}
        />
      )}

      {/* Storyboard Scene Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {scenes.map((scene) => {
          const isCurrent = currentTime >= scene.startTime && currentTime < scene.endTime;
          const hasVisual = Boolean(scene.videoUrl);
          const attachedAsset = projectAssets.find(
            (a) => a.id === scene.videoAssetId || a.id === scene.visualAssetId
          );
          const assetStatus = attachedAsset?.status || 'approved';
          const assetVersion = attachedAsset?.version || 1;

          return (
            <div
              key={scene.id}
              className={`rounded-2xl p-4 transition-all border flex flex-col justify-between space-y-4 shadow-xs ${
                isCurrent
                  ? 'bg-white border-ink ring-2 ring-coral-soft shadow-md'
                  : 'bg-white border-line hover:border-[#D5CFC3]'
              }`}
            >
              {/* Scene Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs text-ink shadow-2xs"
                    style={{ backgroundColor: scene.colorTheme.accent }}
                  >
                    0{scene.id}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-ink font-heading">{scene.name}</h4>
                    <span className="text-xs font-mono text-ink/70">{scene.subtitle}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpenEdit(scene)}
                    className="px-2 py-1 rounded-lg bg-wash hover:bg-ink hover:text-white text-ink text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer border border-line shadow-2xs"
                    title="Edit Scene Content"
                  >
                    <Edit3 className="w-3 h-3 text-coral-ink" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => onSelectScene(scene.startTime)}
                    className="px-2.5 py-1 rounded-lg bg-lilac-soft hover:bg-ink hover:text-white text-ink text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer border border-line shadow-2xs"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Preview</span>
                  </button>
                </div>
              </div>

              {/* On-Screen Text & Visual Concept */}
              <div className="space-y-2.5 bg-wash p-3 rounded-xl border border-line text-xs">
                <div>
                  <span className="text-xs font-bold text-ink/70 flex items-center gap-1 mb-1">
                    <Monitor className="w-3 h-3 text-ink" /> On-Screen Typography
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {scene.onScreenText.map((t, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-white text-ink border border-line font-semibold shadow-2xs"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-bold text-ink/70 flex items-center gap-1 mb-1">
                    <Sparkles className="w-3 h-3 text-coral-ink" /> Visual Motion Direction
                  </span>
                  <p className="text-ink/80 text-xs leading-relaxed">{scene.keyVisual}</p>
                </div>
              </div>

              {/* Voiceover Snippet */}
              <div className="bg-wash p-3 rounded-xl border border-line flex items-start gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-coral-ink shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-bold text-ink block">
                    Voiceover Delivery
                  </span>
                  <p className="text-xs text-ink/85 italic mt-0.5">"{scene.voiceover}"</p>
                </div>
              </div>

              {/* AI Visual Status Bar & Trigger */}
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                {hasVisual ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Status Pill */}
                    {assetStatus === 'approved' ? (
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>v{assetVersion} Approved</span>
                      </div>
                    ) : assetStatus === 'rejected' ? (
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 font-bold text-xs">
                        <span>v{assetVersion} Rejected (Blocked)</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-bold text-xs">
                          <span>v{assetVersion} Reviewing</span>
                        </div>
                        {attachedAsset && onApproveAsset && (
                          <button
                            type="button"
                            onClick={() => onApproveAsset(attachedAsset.id)}
                            className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {attachedAsset && onRejectAsset && (
                          <button
                            type="button"
                            onClick={() => onRejectAsset(attachedAsset.id)}
                            className="px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    )}

                    <button
                      onClick={() => handleDetachVisual(scene.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                      title="Detach AI Visual"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400 font-medium">
                    Vector Graphic Fallback
                  </span>
                )}

                <button
                  onClick={() => setVisualGeneratorScene(scene)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    hasVisual
                      ? 'bg-slate-100 hover:bg-slate-200 text-ink'
                      : 'bg-linear-to-r from-ink to-[#253A5E] hover:from-[#253A5E] hover:to-ink text-white shadow-2xs'
                  }`}
                >
                  <Video className="w-3.5 h-3.5 text-mint" />
                  <span>{hasVisual ? 'Change / Re-generate' : 'Generate AI Visual'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
