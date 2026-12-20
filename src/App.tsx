import React, { useRef, useState } from 'react';
import { CalendarDays, ChevronDown, Film, FolderKanban, GalleryHorizontal, Palette } from 'lucide-react';
import { CalendarPage } from './calendar/CalendarPage';
import type { PostDraft } from './calendar/types';
import { JODOCO_LOGO } from './brand/assets';
import { AssetLibraryView } from './components/AssetLibraryView';
import { BrandPage } from './components/BrandPage';
import { CarouselStudio } from './components/CarouselStudio';
import { ClassicReel } from './components/ClassicReel';
import { ContentEngineView } from './components/ContentEngineView';
import { ProductionQualityView } from './components/ProductionQualityView';
import { ProjectManagerModal } from './components/ProjectManagerModal';
import { Notice } from './ui/kit';
import { useProjectWorkspace } from './project-engine';
import type { WorkspaceTab } from './project-engine/types';
import { DEFAULT_BRAND } from './reel-engine/types';
import { ReelStudio } from './reel-engine/ui/ReelStudio';

const MAIN: { id: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
  { id: 'reel', label: 'Reels', icon: <Film className="w-5 h-5" /> },
  { id: 'carousel', label: 'Carousel', icon: <GalleryHorizontal className="w-5 h-5" /> },
  { id: 'calendar', label: 'Calendar', icon: <CalendarDays className="w-5 h-5" /> },
  { id: 'brand', label: 'Brand', icon: <Palette className="w-5 h-5" /> },
];
const OLDER: { id: WorkspaceTab; label: string }[] = [
  { id: 'content', label: 'Content planner' },
  { id: 'classic', label: 'Classic reel' },
  { id: 'assets', label: 'Asset library' },
  { id: 'quality', label: 'Quality check' },
];

export default function App() {
  const w = useProjectWorkspace();
  const { activeProject, activeTab, setActiveTab } = w;
  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState<PostDraft | null>(null);
  const older = useRef<HTMLDetailsElement>(null);

  const brand = activeProject.brandKit ?? DEFAULT_BRAND;
  const script = activeProject.generatedContent?.coreReel.scenes.map((s) => s.voiceoverScript).join(' ') || activeProject.originalScript;

  const plan = (post: PostDraft) => {
    setDraft(post);
    setActiveTab('calendar');
  };
  const openReel = (reelId: string) => {
    const owner = activeProject.reelId === reelId ? activeProject : w.projects.find((p) => p.reelId === reelId);
    if (owner) w.switchProject(owner.id);
    else w.updateActiveProject((prev) => ({ ...prev, reelId }));
    setActiveTab('reel');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-[224px_minmax(0,1fr)]">
      <aside className="p-4 lg:sticky lg:top-0 lg:h-screen flex flex-col gap-4 lg:gap-6">
        <div className="flex lg:flex-col items-center lg:items-stretch justify-between gap-3 lg:gap-5">
          <img src={JODOCO_LOGO} alt="JodoCo" className="h-11 lg:h-14 w-auto self-start object-contain" />
          <button onClick={() => setManaging(true)} className="flex items-center gap-2 min-w-0 rounded-lg bg-white border border-line px-3 py-2 text-sm font-semibold text-left hover:bg-lilac-soft cursor-pointer" aria-label={`Project: ${activeProject.name}. Switch or manage projects`}>
            <FolderKanban className="w-4 h-4 shrink-0" />
            <span className="truncate flex-1 max-w-40 lg:max-w-none">{activeProject.name}</span>
            <ChevronDown className="w-4 h-4 shrink-0" />
          </button>
        </div>

        <nav aria-label="Main" className="grid grid-cols-4 lg:grid-cols-1 gap-1">
          {MAIN.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              aria-current={activeTab === t.id ? 'page' : undefined}
              className={`flex flex-col lg:flex-row items-center gap-1 lg:gap-3 rounded-lg px-2 lg:px-3 py-2 text-xs lg:text-base font-semibold cursor-pointer transition-colors ${activeTab === t.id ? 'bg-ink text-white' : 'hover:bg-lilac-soft'}`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </nav>

        <details ref={older} className="lg:mt-auto text-sm" open={OLDER.some((t) => t.id === activeTab) || undefined}>
          <summary className="px-3 py-1.5 font-semibold text-ink/75 cursor-pointer rounded-lg hover:bg-lilac-soft">Older tools</summary>
          <div className="flex flex-wrap lg:flex-col gap-1 mt-1">
            {OLDER.map((t) => (
              <button key={t.id} onClick={() => setActiveTab(t.id)} aria-current={activeTab === t.id ? 'page' : undefined} className={`text-left rounded-lg px-3 py-1.5 font-medium cursor-pointer ${activeTab === t.id ? 'bg-ink text-white' : 'hover:bg-lilac-soft'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </details>
      </aside>

      <main className="bg-white min-w-0 p-4 sm:p-8 lg:my-3 lg:mr-3 rounded-t-2xl lg:rounded-2xl">
        {w.saveStatus === 'failed' && (
          <div className="mb-6">
            <Notice tone="error">Your latest changes are not saved, because this browser's storage is full. Open Projects, back everything up, then delete a project you no longer need.</Notice>
          </div>
        )}
        {activeTab === 'reel' && (
          <ReelStudio
            key={activeProject.id}
            topic={activeProject.topic}
            script={script}
            reelId={activeProject.reelId}
            brand={activeProject.brandKit}
            onReelChange={(reelId) => w.updateActiveProject((prev) => ({ ...prev, reelId }))}
            onBrandChange={(brandKit) => w.updateActiveProject((prev) => ({ ...prev, brandKit }))}
            onPlan={plan}
          />
        )}
        {activeTab === 'carousel' && (
          <CarouselStudio
            key={activeProject.id}
            project={activeProject.carouselProject}
            brand={brand}
            script={script}
            onChange={w.updateCarouselProject}
            onPlan={() => plan({ kind: 'carousel', projectId: activeProject.id, title: (activeProject.carouselProject.slides[0]?.headline || activeProject.name).slice(0, 200) })}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarPage
            projects={w.projects}
            draft={draft}
            onDraftUsed={() => setDraft(null)}
            onOpenReel={openReel}
            onOpenCarousel={(id) => {
              w.switchProject(id);
              setActiveTab('carousel');
            }}
          />
        )}
        {activeTab === 'brand' && <BrandPage brand={brand} onChange={(brandKit) => w.updateActiveProject((prev) => ({ ...prev, brandKit }))} />}
        {activeTab === 'assets' && (
          <AssetLibraryView
            assets={activeProject.assets || []}
            scenes={activeProject.reelProject.scenes}
            onAddAsset={w.addAsset}
            onRemoveAsset={w.removeAsset}
            onUpdateAssetStatus={w.updateAssetStatus}
            onApproveAsset={w.approveAsset}
            onRejectAsset={w.rejectAsset}
            onArchiveAsset={w.archiveAsset}
            onUseAssetInScene={w.useAssetInScene}
            onOpenGeneratorForScene={() => setActiveTab('classic')}
          />
        )}
        {activeTab === 'content' && (
          <ContentEngineView
            initialTopic={activeProject.topic}
            initialRawScript={activeProject.originalScript}
            initialContent={activeProject.generatedContent}
            onUpdateTopic={(topic) => w.updateActiveProject({ topic })}
            onUpdateRawScript={(originalScript) => w.updateActiveProject({ originalScript })}
            onUpdateContent={w.updateGeneratedContent}
            onBuildReel={(reel) => {
              w.buildReelFromContent(reel);
              setActiveTab('classic');
            }}
            onBuildCarousel={(carousel) => {
              w.buildCarouselFromContent(carousel);
              setActiveTab('carousel');
            }}
            hasReelEdits={activeProject.reelProject.scenes.length > 0}
            hasCarouselEdits={activeProject.carouselProject.slides.length > 0}
          />
        )}
        {activeTab === 'classic' && (
          <ClassicReel
            key={activeProject.id}
            project={activeProject.reelProject}
            topic={activeProject.topic}
            assets={activeProject.assets || []}
            onUpdate={w.updateReelProject}
            onAddAsset={w.addAsset}
            onApproveAsset={w.approveAsset}
            onRejectAsset={w.rejectAsset}
            onOpenReels={() => setActiveTab('reel')}
          />
        )}
        {activeTab === 'quality' && <ProductionQualityView project={activeProject} onUpdateProject={w.updateActiveProject} onNavigateToTab={(tab) => setActiveTab(tab === 'reel' ? 'classic' : tab)} />}
      </main>

      <ProjectManagerModal
        isOpen={managing}
        onClose={() => setManaging(false)}
        projects={w.projects}
        activeProjectId={w.activeProjectId}
        onSelectProject={w.switchProject}
        onCreateProject={w.createNewProject}
        onRenameProject={w.renameProject}
        onDuplicateProject={w.duplicateProject}
        onDeleteProject={w.deleteProject}
        onAddProjects={w.addProjects}
      />
    </div>
  );
}
