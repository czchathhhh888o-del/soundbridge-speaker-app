import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { AndroidGuidePanel } from './components/AndroidGuidePanel';
import { DualDeviceRoomPanel } from './components/DualDeviceRoomPanel';
import { EqualizerPanel } from './components/EqualizerPanel';
import { NowPlayingConsole } from './components/NowPlayingConsole';
import { SpeakerPanel } from './components/SpeakerPanel';
import { TrackLibraryPanel } from './components/TrackLibraryPanel';
import { EQ_PRESETS, SpeakerAudioEngine } from './lib/audioEngine';
import {
  enumerateAudioOutputSpeakers,
  getBrowserCapabilities,
  promptAndUnlockAudioOutputs,
  scanSingleBleDevice,
} from './lib/speakerManager';
import { createBuiltInTestTracks } from './lib/synthTracks';
import {
  deleteSavedLocalTrack,
  loadSavedLocalTracks,
  saveLocalAudioFile,
} from './lib/trackStorage';
import { type RemoteCommandPayload, useSpeakerRoom } from './lib/useSpeakerRoom';
import type {
  AudioOutputDeviceInfo,
  AudioTrack,
  BleScannedDevice,
  RoomPlaybackState,
  RoomSharedTrackMeta,
} from './types/audio';

type ActiveSection = 'player' | 'speakers' | 'equalizer' | 'android';

export function App() {
  const engineRef = useRef<SpeakerAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new SpeakerAudioEngine();
  }
  const engine = engineRef.current;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speakersSectionRef = useRef<HTMLDivElement | null>(null);

  const [activeSection, setActiveSection] = useState<ActiveSection>('player');
  const [tracks, setTracks] = useState<AudioTrack[]>(() => createBuiltInTestTracks());
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoop, setIsLoop] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const [eqGains, setEqGains] = useState<number[]>([0, 0, 0, 0, 0]);
  const [activePresetId, setActivePresetId] = useState<string | null>('flat');

  const [outputs, setOutputs] = useState<AudioOutputDeviceInfo[]>([]);
  const [hasNamedLabels, setHasNamedLabels] = useState(false);
  const [selectedSinkId, setSelectedSinkId] = useState<string>('default');
  const [secondarySinkId, setSecondarySinkId] = useState<string | null>(null);
  const [isRefreshingSpeakers, setIsRefreshingSpeakers] = useState(false);
  const [isScanningBle, setIsScanningBle] = useState(false);
  const [bleDevices, setBleDevices] = useState<BleScannedDevice[]>([]);
  const [speakerMessage, setSpeakerMessage] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  const [guestLocalAudioEnabled, setGuestLocalAudioEnabled] = useState(false);

  const capabilities = useMemo(() => getBrowserCapabilities(), []);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? tracks[0] ?? null,
    [tracks, currentTrackId]
  );

  const activeSpeaker = useMemo(
    () => outputs.find((d) => d.deviceId === selectedSinkId) ?? outputs[0],
    [outputs, selectedSinkId]
  );

  const secondarySpeaker = useMemo(
    () => (secondarySinkId ? outputs.find((d) => d.deviceId === secondarySinkId) ?? null : null),
    [outputs, secondarySinkId]
  );

  const combinedSpeakerLabel = useMemo(() => {
    const primary = activeSpeaker?.label || 'System Default Audio Output';
    if (secondarySpeaker) {
      return `${primary} + ${secondarySpeaker.label}`;
    }
    return primary;
  }, [activeSpeaker, secondarySpeaker]);

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;
  const roleRef = useRef<'host' | 'guest' | null>(null);
  const guestLocalRef = useRef(guestLocalAudioEnabled);
  guestLocalRef.current = guestLocalAudioEnabled;

  // Set default selected track ID once tracks initialize
  useEffect(() => {
    if (!currentTrackId && tracks.length > 0) {
      setCurrentTrackId(tracks[0].id);
    }
  }, [currentTrackId, tracks]);

  // Load saved local songs from IndexedDB
  useEffect(() => {
    let active = true;
    void loadSavedLocalTracks().then((saved) => {
      if (!active || saved.length === 0) return;
      setTracks((prev) => [...saved, ...prev]);
      setCurrentTrackId(saved[0].id);
    });
    return () => {
      active = false;
    };
  }, []);

  // Enumerate connected audio output speakers & subscribe to hotplug events
  const refreshSpeakers = useCallback(async () => {
    setIsRefreshingSpeakers(true);
    try {
      const result = await enumerateAudioOutputSpeakers();
      setOutputs(result.devices);
      setHasNamedLabels(result.hasNamedLabels);
      if (result.devices.length > 0 && !result.devices.some((d) => d.deviceId === selectedSinkId)) {
        setSelectedSinkId(result.devices[0].deviceId);
      }
      if (secondarySinkId && !result.devices.some((d) => d.deviceId === secondarySinkId)) {
        setSecondarySinkId(null);
        void engine.setSecondaryOutputDevice(null);
      }
    } finally {
      setIsRefreshingSpeakers(false);
    }
  }, [selectedSinkId, secondarySinkId, engine]);

  useEffect(() => {
    void refreshSpeakers();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
      const handler = () => {
        void refreshSpeakers();
      };
      navigator.mediaDevices.addEventListener?.('devicechange', handler);
      return () => {
        navigator.mediaDevices.removeEventListener?.('devicechange', handler);
      };
    }
    return undefined;
  }, [refreshSpeakers]);

  const handleSelectTrack = useCallback(
    async (track: AudioTrack, forcePlay = false) => {
      setPlaybackError(null);
      if (track.id === currentTrackId && !forcePlay) {
        try {
          const playing = await engine.togglePlay();
          setIsPlaying(playing);
        } catch (err) {
          setPlaybackError(err instanceof Error ? err.message : 'Unable to play audio.');
        }
        return;
      }

      setCurrentTrackId(track.id);
      setCurrentTime(0);
      setDuration(track.duration);
      try {
        await engine.loadAndPlay(track.objectUrl);
        setIsPlaying(true);
      } catch (err) {
        setIsPlaying(false);
        setPlaybackError(err instanceof Error ? err.message : 'Unable to start audio playback.');
      }
    },
    [currentTrackId, engine]
  );

  // Room event handlers
  const handleSharedTrackAdded = useCallback((meta: RoomSharedTrackMeta) => {
    const asTrack: AudioTrack = {
      id: meta.id,
      title: meta.title,
      artist: `${meta.artist} · Sent by ${meta.uploadedBy}`,
      duration: meta.duration,
      source: 'local',
      mimeType: meta.mimeType,
      addedAt: meta.addedAt,
      objectUrl: meta.url,
    };
    setTracks((prev) => (prev.some((t) => t.id === asTrack.id) ? prev : [asTrack, ...prev]));
  }, []);

  const handleRemoteCommand = useCallback(
    (cmd: RemoteCommandPayload) => {
      if (roleRef.current !== 'host') return;

      if (cmd.command === 'play_shared' && cmd.trackId) {
        const match = tracksRef.current.find((t) => t.id === cmd.trackId);
        if (match) {
          void handleSelectTrack(match, true);
        }
        return;
      }
      if (cmd.command === 'toggle_play') {
        void engine.togglePlay().then(setIsPlaying).catch(() => {});
        return;
      }
      if (cmd.command === 'seek' && typeof cmd.positionSec === 'number') {
        engine.seek(cmd.positionSec);
        return;
      }
      if (cmd.command === 'volume' && typeof cmd.volume === 'number') {
        setVolume(cmd.volume);
        setIsMuted(cmd.volume === 0);
        engine.setVolume(cmd.volume);
        return;
      }
      if (cmd.command === 'next') {
        const list = tracksRef.current;
        if (list.length === 0) return;
        const idx = list.findIndex((t) => t.id === currentTrackRef.current?.id);
        const nextIdx = idx >= 0 ? (idx + 1) % list.length : 0;
        void handleSelectTrack(list[nextIdx], true);
        return;
      }
      if (cmd.command === 'prev') {
        const list = tracksRef.current;
        if (list.length === 0) return;
        const idx = list.findIndex((t) => t.id === currentTrackRef.current?.id);
        const prevIdx = idx > 0 ? idx - 1 : list.length - 1;
        void handleSelectTrack(list[prevIdx], true);
      }
    },
    [engine, handleSelectTrack]
  );

  const handleRemotePlaybackState = useCallback(
    (playback: RoomPlaybackState) => {
      if (roleRef.current !== 'guest') return;
      if (!guestLocalRef.current) return;
      if (!playback.trackId) return;

      const shared = tracksRef.current.find((t) => t.id === playback.trackId);
      if (!shared) return;

      if (currentTrackRef.current?.id !== shared.id) {
        setCurrentTrackId(shared.id);
        if (playback.isPlaying) {
          void engine.loadAndPlay(shared.objectUrl).catch(() => {});
        }
      } else if (playback.isPlaying && engine.audioElement.paused) {
        void engine.togglePlay().catch(() => {});
      } else if (!playback.isPlaying && !engine.audioElement.paused) {
        engine.pause();
      }
    },
    [engine]
  );

  const room = useSpeakerRoom({
    speakerLabel: combinedSpeakerLabel,
    onRemoteCommand: handleRemoteCommand,
    onSharedTrackAdded: handleSharedTrackAdded,
    onRemotePlaybackState: handleRemotePlaybackState,
  });

  roleRef.current = room.role;

  // Ensure all existing shared tracks from room join are present in tracks list
  useEffect(() => {
    if (room.sharedTracks.length === 0) return;
    room.sharedTracks.forEach((meta) => {
      handleSharedTrackAdded(meta);
    });
  }, [room.sharedTracks, handleSharedTrackAdded]);

  // Host broadcasts playback changes to Guest
  useEffect(() => {
    if (room.role !== 'host') return;
    room.syncHostPlayback({
      trackId: currentTrack?.id ?? null,
      title: currentTrack?.title ?? 'Waiting for song',
      artist: currentTrack?.artist ?? '',
      isPlaying,
      positionSec: currentTime,
      volume: isMuted ? 0 : volume,
    });
  }, [room.role, room.syncHostPlayback, currentTrack?.id, currentTrack?.title, currentTrack?.artist, isPlaying, Math.floor(currentTime), volume, isMuted]);

  const playNextTrack = useCallback(() => {
    if (room.role === 'guest') {
      room.sendRemoteCommand('next');
      return;
    }
    if (tracks.length === 0) return;
    if (isShuffle && tracks.length > 1) {
      const candidates = tracks.filter((t) => t.id !== currentTrack?.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) void handleSelectTrack(next, true);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = idx >= 0 ? (idx + 1) % tracks.length : 0;
    void handleSelectTrack(tracks[nextIdx], true);
  }, [room, tracks, currentTrack, isShuffle, handleSelectTrack]);

  const playPrevTrack = useCallback(() => {
    if (room.role === 'guest') {
      room.sendRemoteCommand('prev');
      return;
    }
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = idx > 0 ? idx - 1 : tracks.length - 1;
    void handleSelectTrack(tracks[prevIdx], true);
  }, [room, tracks, currentTrack, handleSelectTrack]);

  useEffect(() => {
    const audio = engine.audioElement;
    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (isLoop) {
        audio.currentTime = 0;
        void audio.play().catch(() => {});
      } else {
        playNextTrack();
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, [engine, isLoop, playNextTrack]);

  useEffect(() => {
    return () => {
      engine.dispose();
    };
  }, [engine]);

  const handleTogglePlay = async () => {
    if (room.role === 'guest' && !guestLocalAudioEnabled) {
      room.sendRemoteCommand('toggle_play');
      return;
    }
    if (!currentTrack) return;
    setPlaybackError(null);
    try {
      if (engine.audioElement.src !== currentTrack.objectUrl) {
        await engine.loadAndPlay(currentTrack.objectUrl);
        setIsPlaying(true);
      } else {
        const playing = await engine.togglePlay();
        setIsPlaying(playing);
      }
    } catch (err) {
      setIsPlaying(false);
      setPlaybackError(err instanceof Error ? err.message : 'Unable to start playback.');
    }
  };

  const handleAddFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac|webm)$/i.test(f.name)
    );
    if (files.length === 0) return;

    // If acting as Guest in a shared speaker room, upload directly to the room speaker
    if (room.role === 'guest' && room.roomId) {
      await room.uploadSharedTrack(files[0]);
      return;
    }

    const added: AudioTrack[] = [];
    for (const file of files) {
      const saved = await saveLocalAudioFile(file);
      added.push(saved);
    }

    setTracks((prev) => [...added, ...prev]);
    if (added[0]) {
      setCurrentTrackId(added[0].id);
      setCurrentTime(0);
      setDuration(added[0].duration);
      try {
        await engine.loadAndPlay(added[0].objectUrl);
        setIsPlaying(true);
      } catch {
        // User can tap play
      }
    }
  };

  const handleDeleteTrack = async (trackId: string) => {
    const target = tracks.find((t) => t.id === trackId);
    if (!target || target.source !== 'local') return;

    if (currentTrack?.id === trackId) {
      engine.pause();
      setIsPlaying(false);
    }
    if (target.objectUrl.startsWith('blob:')) {
      URL.revokeObjectURL(target.objectUrl);
    }
    await deleteSavedLocalTrack(trackId);
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
  };

  const handleSelectSpeaker = async (deviceId: string) => {
    setSpeakerMessage(null);
    if (deviceId === secondarySinkId) {
      setSecondarySinkId(null);
      await engine.setSecondaryOutputDevice(null);
    }
    const res = await engine.setOutputDevice(deviceId);
    if (res.ok) {
      setSelectedSinkId(deviceId);
      const matched = outputs.find((d) => d.deviceId === deviceId);
      setSpeakerMessage({
        type: 'success',
        text: `Primary speaker routed to: ${matched?.label || 'Selected Speaker'}.`,
      });
    } else {
      setSpeakerMessage({
        type: 'error',
        text: res.error || 'Could not switch speaker output.',
      });
    }
  };

  const handleSelectSecondarySpeaker = async (deviceId: string | null) => {
    setSpeakerMessage(null);
    const res = await engine.setSecondaryOutputDevice(deviceId);
    if (res.ok) {
      setSecondarySinkId(deviceId);
      if (deviceId) {
        const matched = outputs.find((d) => d.deviceId === deviceId);
        setSpeakerMessage({
          type: 'success',
          text: `Dual Output active — now playing through both speakers (${matched?.label || 'Speaker 2'}).`,
        });
      } else {
        setSpeakerMessage({
          type: 'info',
          text: 'Second speaker disconnected. Playing on Primary Speaker only.',
        });
      }
    } else {
      setSpeakerMessage({
        type: 'error',
        text: res.error || 'Could not add second speaker output.',
      });
    }
  };

  const handleUnlockSpeakers = async () => {
    setSpeakerMessage(null);
    const res = await promptAndUnlockAudioOutputs();
    await refreshSpeakers();
    if (res.selectedDeviceId) {
      await handleSelectSpeaker(res.selectedDeviceId);
      return;
    }
    if (res.error) {
      setSpeakerMessage({ type: 'error', text: res.error });
    } else {
      setSpeakerMessage({
        type: 'info',
        text: 'Speaker list refreshed. Click any paired Bluetooth speaker below to set Primary or +2nd Speaker.',
      });
    }
  };

  const handleScanBle = async () => {
    setIsScanningBle(true);
    setSpeakerMessage(null);
    try {
      const res = await scanSingleBleDevice();
      if (res.device) {
        const scanned = res.device;
        setBleDevices((prev) => [scanned, ...prev.filter((d) => d.id !== scanned.id)]);
        setSpeakerMessage({
          type: 'success',
          text: `Found BLE device: ${scanned.name}. Note: To stream music, pair Classic Bluetooth audio in your device settings and select it under Detected Audio Outputs.`,
        });
      } else if (res.error) {
        setSpeakerMessage({ type: 'error', text: res.error });
      }
    } finally {
      setIsScanningBle(false);
    }
  };

  const handleBandChange = (index: number, gainDb: number) => {
    setActivePresetId(null);
    setEqGains((prev) => {
      const next = [...prev];
      next[index] = gainDb;
      return next;
    });
    engine.setBandGain(index, gainDb);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setEqGains([...preset.gains]);
    engine.setAllBandGains([...preset.gains]);
  };

  const handleResetEq = () => {
    handleApplyPreset('flat');
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    if (val > 0 && isMuted) setIsMuted(false);
    engine.setVolume(val);
    if (room.role === 'guest') {
      room.sendRemoteCommand('volume', { volume: val });
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    engine.setVolume(nextMuted ? 0 : volume);
    if (room.role === 'guest') {
      room.sendRemoteCommand('volume', { volume: nextMuted ? 0 : volume });
    }
  };

  const handleSeek = (sec: number) => {
    if (room.role === 'guest') {
      room.sendRemoteCommand('seek', { positionSec: sec });
      if (!guestLocalAudioEnabled) return;
    }
    engine.seek(sec);
  };

  const readFrequencyData = useCallback(() => engine.readFrequencyData(), [engine]);

  // Display mirrored host playback on Guest console when remote-controlling
  const consoleTrack: AudioTrack | null =
    room.role === 'guest' && room.roomPlayback && !guestLocalAudioEnabled
      ? {
          id: room.roomPlayback.trackId || 'remote',
          title: room.roomPlayback.title,
          artist: room.roomPlayback.artist || `Host Speaker · ${room.hostSpeakerLabel}`,
          duration: 0,
          source: 'local',
          mimeType: 'audio/mpeg',
          addedAt: room.roomPlayback.updatedAt,
          objectUrl: '',
        }
      : currentTrack;

  const consolePlaying =
    room.role === 'guest' && room.roomPlayback && !guestLocalAudioEnabled
      ? room.roomPlayback.isPlaying
      : isPlaying;

  const consoleSpeakerLabel =
    room.role === 'guest'
      ? `Host Speaker (${room.hostSpeakerLabel}) · ${room.devices.length} Devices Linked`
      : room.roomId
        ? `${combinedSpeakerLabel} · Room ${room.roomId} (${room.devices.length} Devices)`
        : combinedSpeakerLabel;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Top Bar Contract: 3 zones (Wordmark — 4 nav links — 1 primary CTA) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('player');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SoundBridge
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {(
              [
                { id: 'player', label: 'Player' },
                { id: 'speakers', label: 'Speakers' },
                { id: 'equalizer', label: 'Equalizer' },
                { id: 'android', label: 'Build APK' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeSection === item.id
                    ? 'text-[#2563EB] underline underline-offset-8 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void handleAddFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Songs</span>
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation Row */}
        <nav className="flex md:hidden items-center justify-around border-t border-slate-100 px-2 py-1.5 bg-white">
          {(
            [
              { id: 'player', label: 'Player' },
              { id: 'speakers', label: 'Speakers' },
              { id: 'equalizer', label: 'Equalizer' },
                { id: 'android', label: 'Build APK' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeSection === item.id
                  ? 'bg-[#2563EB]/10 text-[#2563EB]'
                  : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <NowPlayingConsole
          currentTrack={consoleTrack}
          isPlaying={consolePlaying}
          currentTime={
            room.role === 'guest' && room.roomPlayback && !guestLocalAudioEnabled
              ? room.roomPlayback.positionSec
              : currentTime
          }
          duration={duration}
          volume={
            room.role === 'guest' && room.roomPlayback && !guestLocalAudioEnabled
              ? room.roomPlayback.volume
              : volume
          }
          isMuted={isMuted}
          isLoop={isLoop}
          isShuffle={isShuffle}
          activeSpeakerLabel={consoleSpeakerLabel}
          isBluetoothSpeaker={Boolean(activeSpeaker?.isLikelyBluetooth)}
          playbackError={playbackError}
          readFrequencyData={readFrequencyData}
          onTogglePlay={() => void handleTogglePlay()}
          onPrev={playPrevTrack}
          onNext={playNextTrack}
          onSeek={handleSeek}
          onChangeVolume={handleVolumeChange}
          onToggleMute={handleToggleMute}
          onToggleLoop={() => setIsLoop((v) => !v)}
          onToggleShuffle={() => setIsShuffle((v) => !v)}
          onPickSpeakerClick={() => {
            setActiveSection('speakers');
            speakersSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        {activeSection === 'android' ? (
          <AndroidGuidePanel />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: 2-Device Shared Speaker Room + Song Library */}
            <div
              className={`lg:col-span-7 space-y-6 ${
                activeSection === 'speakers' || activeSection === 'equalizer' ? 'hidden lg:block' : ''
              }`}
            >
              <DualDeviceRoomPanel
                roomId={room.roomId}
                role={room.role}
                connectionStatus={room.connectionStatus}
                devices={room.devices}
                sharedTracks={room.sharedTracks}
                roomPlayback={room.roomPlayback}
                activeSpeakerLabel={room.hostSpeakerLabel}
                deviceName={room.deviceName}
                guestLocalAudioEnabled={guestLocalAudioEnabled}
                roomError={room.roomError}
                isUploadingTrack={room.isUploadingTrack}
                onChangeDeviceName={room.setDeviceName}
                onCreateRoom={room.createRoom}
                onJoinRoom={room.joinRoom}
                onLeaveRoom={room.leaveRoom}
                onUploadSharedTrack={(file) => void room.uploadSharedTrack(file)}
                onPlaySharedTrack={(track) => {
                  if (room.role === 'guest') {
                    room.sendRemoteCommand('play_shared', { trackId: track.id });
                  } else {
                    const localMatch = tracks.find((t) => t.id === track.id);
                    if (localMatch) {
                      void handleSelectTrack(localMatch, true);
                    }
                  }
                }}
                onToggleGuestLocalAudio={() => setGuestLocalAudioEnabled((v) => !v)}
              />

              <TrackLibraryPanel
                tracks={tracks}
                currentTrackId={currentTrack?.id ?? null}
                isPlaying={isPlaying}
                onSelectTrack={(track) => void handleSelectTrack(track)}
                onAddFiles={(files) => void handleAddFiles(files)}
                onDeleteTrack={(id) => void handleDeleteTrack(id)}
              />
            </div>

            {/* Right Column: Dual-Speaker Output Routing + Equalizer */}
            <div className="lg:col-span-5 space-y-6">
              <div
                ref={speakersSectionRef}
                className={activeSection === 'equalizer' ? 'hidden lg:block' : ''}
              >
                <SpeakerPanel
                  outputs={outputs}
                  selectedSinkId={selectedSinkId}
                  secondarySinkId={secondarySinkId}
                  hasNamedLabels={hasNamedLabels}
                  isRefreshing={isRefreshingSpeakers}
                  isScanningBle={isScanningBle}
                  bleDevices={bleDevices}
                  capabilities={capabilities}
                  speakerMessage={speakerMessage}
                  onRefreshSpeakers={() => void refreshSpeakers()}
                  onUnlockSpeakers={() => void handleUnlockSpeakers()}
                  onSelectSpeaker={(id) => void handleSelectSpeaker(id)}
                  onSelectSecondarySpeaker={(id) => void handleSelectSecondarySpeaker(id)}
                  onScanBle={() => void handleScanBle()}
                  onOpenAndroidGuide={() => setActiveSection('android')}
                />
              </div>

              <div className={activeSection === 'speakers' ? 'hidden lg:block' : ''}>
                <EqualizerPanel
                  gains={eqGains}
                  activePresetId={activePresetId}
                  onChangeBand={handleBandChange}
                  onApplyPreset={handleApplyPreset}
                  onReset={handleResetEq}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
