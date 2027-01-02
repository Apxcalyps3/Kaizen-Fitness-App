import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FitnessProvider } from '../store/useFitnessStore';

const mocks = vi.hoisted(() => ({
  isNativeMediaControlAvailable: vi.fn(() => false),
  getNowPlaying: vi.fn(),
  sendMediaCommand: vi.fn(),
  openMusicApp: vi.fn(() => ({ launched: true, url: 'spotify://' })),
  launchNativeMusicApp: vi.fn().mockResolvedValue({ launched: true, url: null }),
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
    launchNativeMusicApp: mocks.launchNativeMusicApp,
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

  it('renders album artwork with object-cover and falls back to icon on error', async () => {
    mocks.isNativeMediaControlAvailable.mockReturnValue(true);
    mocks.getNowPlaying.mockResolvedValue({
      native: true,
      hasPermission: true,
      isPlaying: true,
      title: 'TIME OUT',
      artist: 'HANABIE.',
      album: '',
      sourceApp: 'com.spotify.music',
      artwork: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    });

    const { container } = renderMusicBar();

    await waitFor(() => {
      expect(screen.getByText('TIME OUT')).toBeInTheDocument();
    });

    const img = container.querySelector('img');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'data:image/jpeg;base64,/9j/4AAQSkZJRg==');
    expect(img).toHaveClass('object-cover');

    // Trigger image load failure -> falls back to Music2 icon
    if (img) fireEvent.error(img);
    await waitFor(() => {
      expect(container.querySelector('img')).not.toBeInTheDocument();
    });
  });

  it('launches active sourceApp even when preferredMusicApp is none', async () => {
    mocks.isNativeMediaControlAvailable.mockReturnValue(true);
    mocks.getNowPlaying.mockResolvedValue({
      native: true,
      hasPermission: true,
      isPlaying: true,
      title: 'TIME OUT',
      artist: 'HANABIE.',
      album: '',
      sourceApp: 'com.spotify.music',
      artwork: '',
    });

    renderMusicBar();

    await waitFor(() => {
      expect(screen.getByText('TIME OUT')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /launch music/i }));

    await waitFor(() => {
      expect(mocks.launchNativeMusicApp).toHaveBeenCalledWith(
        'none',
        '',
        'com.spotify.music'
      );
    });
  });
});
