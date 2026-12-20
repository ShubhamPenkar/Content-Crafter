import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Trash2, Upload } from 'lucide-react';
import { MUSIC_STYLES } from '../types';
import { iconButton, input, secondary } from '../../ui/kit';
import { api } from './api';

interface Props {
  value: string;
  /** Names of uploaded tracks. */
  tracks: string[];
  onChange: (music: string) => void;
  onTracksChange: (tracks: string[]) => void;
  /** Called when a track starts, so the reel can be paused. */
  onPlay: () => void;
  onError: (message: string | null) => void;
}

const trackLabel = (name: string) => name.replace(/\.\w+$/, '');

export const MusicPicker: React.FC<Props> = ({ value, tracks, onChange, onTracksChange, onPlay, onError }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<'loading' | 'on' | null>(null);
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  const uploaded = tracks.includes(value);

  const stop = () => {
    audio.current?.pause();
    setPlaying(null);
  };
  const play = (music: string) => {
    const url = api.musicUrl(music);
    const el = audio.current!;
    if (!url) return stop();
    onPlay();
    onError(null);
    setPlaying('loading');
    el.src = url;
    el.volume = 0.6;
    el.play().then(
      () => setPlaying('on'),
      (e) => {
        // Choosing another track, or stopping, interrupts the one that was loading.
        if (e.name === 'AbortError') return;
        setPlaying(null);
        onError('This track could not be played.');
      }
    );
  };
  useEffect(() => () => audio.current?.pause(), []);

  const choose = (music: string) => {
    onChange(music);
    if (playing) play(music);
  };
  const run = async (kind: 'upload' | 'remove', job: () => Promise<void>) => {
    setBusy(kind);
    onError(null);
    try {
      await job();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const upload = (file?: File) =>
    file &&
    run('upload', async () => {
      const { name } = await api.addMusic(file);
      onTracksChange([...tracks, name]);
      choose(name);
    });
  const remove = () =>
    run('remove', async () => {
      stop();
      await api.removeMusic(value);
      onTracksChange(tracks.filter((t) => t !== value));
      onChange('upbeat');
    });

  return (
    <>
      <audio ref={audio} loop />
      <div className="flex gap-2">
        <select aria-label="Music" className={input} value={value} onChange={(e) => choose(e.target.value)}>
          {MUSIC_STYLES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          {tracks.length > 0 && (
            <optgroup label="Your music">
              {tracks.map((t) => <option key={t} value={t}>{trackLabel(t)}</option>)}
            </optgroup>
          )}
          <option value="none">None (add audio in Instagram)</option>
        </select>
        <button type="button" className={`${iconButton} shrink-0`} disabled={value === 'none'} aria-label={playing ? 'Stop music' : 'Listen to this music'} onClick={() => (playing ? stop() : play(value))}>
          {playing === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
        {uploaded && (
          <button type="button" className={`${iconButton} shrink-0`} disabled={Boolean(busy)} aria-label="Delete this track" title="Delete this track" onClick={remove}><Trash2 className="w-4 h-4" /></button>
        )}
      </div>
      <label className={`${secondary} mt-2 focus-within:ring-2 focus-within:ring-lilac ${busy ? 'pointer-events-none opacity-50' : ''}`}>
        {busy === 'upload' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} {busy === 'upload' ? 'Adding your music' : 'Upload music'}
        <input type="file" accept="audio/*,.mp3,.m4a,.wav,.aac" className="sr-only" disabled={Boolean(busy)} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <p className="mt-1.5 text-xs text-ink/70">Only use songs you have the rights to, or Instagram may mute the reel.</p>
    </>
  );
};
