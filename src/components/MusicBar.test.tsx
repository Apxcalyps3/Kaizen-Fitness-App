import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FitnessProvider } from '../store/useFitnessStore';

const mocks = vi.hoisted(() => ({
  isNativeMediaControlAvailable: vi.fn(() => false),
  getNowPlaying: vi.fn(),
  sendMediaCommand: vi.fn(),
  openMusicApp: vi.fn(() => ({ launched: true, url: 'spotify://' })),
  openNotificationAccessSettings: vi.fn().mockResolvedValue(true),
}));

vi.mock('../utils/musicController', async () => {
  const actual = await vi.importActual<typeof import('../utils/musicController')>(
    '../utils/musicController'
  );
  return {
    ...actual,
    isNativeMediaControlAvailable: mocks.isNativeMediaControlAvailable,
    getNowPlaying: mocks.getNowPlaying,
    sendMediaCommand: mocks.sendMediaCommand,
    openMusicApp: mocks.openMusicApp,
    openNotificationAccessSettings: mocks.openNotificationAccessSettings,
  };
});

import { MusicBar } from './MusicBar';

const renderMusicBar = () =>
  render(
    <FitnessProvider>
      <MusicBar />
    </FitnessProvider>
  );

describe('MusicBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isNativeMediaControlAvailable.mockReturnValue(false);
    mocks.getNowPlaying.mockResolvedValue({
      native: true,
      hasPermission: true,
      isPlaying: false,
      title: 'Eye of the Tiger',
      artist: 'Survivor',
      album: '',
      sourceApp: 'com.spotify.music',
    });
    mocks.sendMediaCommand.mockResolvedValue({
      handled: true,
      native: true,
      command: 'playPause',
    });
  });

  it('hides itself completely on web / iOS PWA', () => {
    const { container } = renderMusicBar();
    expect(container.firstChild).toBeNull();
    expect(mocks.getNowPlaying).not.toHaveBeenCalled();
  });

  it('optimistically toggles play/pause visual state and refreshes on focus on native Android', async () => {
    mocks.isNativeMediaControlAvailable.mockReturnValue(true);

    renderMusicBar();

    await waitFor(() => {
      expect(screen.getByText('Eye of the Tiger')).toBeInTheDocument();
    });

    const toggleBtn = screen.getByRole('button', { name: /play or pause music/i });
    fireEvent.click(toggleBtn);

    // Visual toggle switches immediately without waiting for native polling
    expect(screen.getByRole('button', { name: /pause music/i })).toBeInTheDocument();
    expect(mocks.sendMediaCommand).toHaveBeenCalledWith('playPause');

    const callsBeforeFocus = mocks.getNowPlaying.mock.calls.length;
    fireEvent(window, new Event('focus'));
    await waitFor(() => {
      expect(mocks.getNowPlaying.mock.calls.length).toBeGreaterThan(callsBeforeFocus);
    });
  });

  it('shows playing status and aria-pressed when audio is playing without track metadata', async () => {
    mocks.isNativeMediaControlAvailable.mockReturnValue(true);
    mocks.getNowPlaying.mockResolvedValue({
      native: true,
      hasPermission: true,
      isPlaying: true,
      title: '',
      artist: '',
      album: '',
      sourceApp: '',
    });

    const { rerender } = renderMusicBar();

    await waitFor(() => {
      expect(screen.getByText('Playing audio')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /pause music/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    mocks.getNowPlaying.mockResolvedValue({
      native: true,
      hasPermission: false,
      isPlaying: true,
      title: '',
      artist: '',
      album: '',
      sourceApp: '',
    });

    fireEvent(window, new Event('focus'));
    rerender(
      <FitnessProvider>
        <MusicBar />
      </FitnessProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByText('Playing · Grant access for track info')
      ).toBeInTheDocument();
    });
  });
});
