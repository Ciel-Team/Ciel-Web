import { useCallback, useEffect, useRef, useState } from 'react';
import { shareArtist } from '@ciel/shared/ciel-links';
import { MoreHorizontal } from '@/components/icons/UiIcons';
import { DownloadIcon, PlayLastIcon, PlayNextIcon, ShareIcon } from '@/components/icons/MenuIcons';
import { overlayGlassButtonClass } from '@/components/BackButton';
import { Menu, MenuItem, MenuSeparator } from '@/components/Menu';
import { Dialog, DialogButton } from '@/components/Dialog';
import { fetchArtistCatalog, needsCatalogConfirmation } from '@/data/music/artistCatalog';
import type { ArtistPage, Track } from '@/data/music/types';
import { cancelAlbumDownload, downloadAlbum, useDownloads } from '@/playback/download';
import { usePlayer } from '@/state/player';
import { copyText, toast } from '@/state/toast';

export function ArtistActions({ artist, artwork, className }: {
  artist: ArtistPage;
  artwork: string | null;
  className: string;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmation, setConfirmation] = useState<Track[] | null>(null);
  const request = useRef<AbortController | null>(null);
  const collectionId = `artist:${artist.id}`;
  const batch = useDownloads((s) => s.collections[collectionId]);
  const close = useCallback(() => setAnchor(null), []);
  useEffect(() => () => { request.current?.abort(); }, []);

  const queueDownload = (tracks: Track[]) => {
    setConfirmation(null);
    if (!tracks.length) { toast('No playable songs found for this artist'); return; }
    void downloadAlbum(collectionId, artist.name, tracks);
  };
  const download = async () => {
    close();
    if (batch) { cancelAlbumDownload(collectionId); return; }
    if (loading) { request.current?.abort(); setLoading(false); return; }
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    toast(`Loading ${artist.name}’s catalogue…`);
    try {
      const tracks = await fetchArtistCatalog(artist, controller.signal);
      if (controller.signal.aborted) return;
      if (needsCatalogConfirmation(tracks.length)) setConfirmation(tracks);
      else queueDownload(tracks);
    } catch (error) {
      if (!controller.signal.aborted) toast(error instanceof Error ? error.message : 'Couldn’t load the artist catalogue');
    } finally {
      if (request.current === controller) { request.current = null; setLoading(false); }
    }
  };
  const source = { title: `${artist.name}: Top Songs`, type: 'artist' as const, id: artist.id };
  return <>
    <button type="button" className={`${overlayGlassButtonClass} ${className}`}
      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      aria-label="Artist options" title="More" aria-haspopup="menu" aria-expanded={!!anchor}
      onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}>
      <MoreHorizontal size={19} strokeWidth={2} />
    </button>
    {anchor && <Menu anchor={anchor} onClose={close} label="Artist options">
      <MenuItem icon={<PlayNextIcon />} disabled={!artist.topSongs.length} onSelect={() => {
        close(); usePlayer.getState().playNext(artist.topSongs, source); toast('Playing next');
      }}>Play next</MenuItem>
      <MenuItem icon={<PlayLastIcon />} disabled={!artist.topSongs.length} onSelect={() => {
        close(); usePlayer.getState().addToQueue(artist.topSongs, source); toast('Added to queue');
      }}>Add to queue</MenuItem>
      <MenuSeparator />
      <MenuItem icon={<DownloadIcon />} onSelect={() => void download()}>
        {batch ? 'Cancel download' : loading ? 'Cancel catalogue lookup' : 'Download'}
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<ShareIcon />} onSelect={() => {
        close();
        const url = shareArtist(artist.id, { title: artist.name, art: artwork });
        if (url) void copyText(url, 'Link copied');
      }}>Share</MenuItem>
    </Menu>}
    {confirmation && <Dialog title="Download artist catalogue?"
      description={`Download ${confirmation.length.toLocaleString()} songs by ${artist.name}?`}
      onClose={() => setConfirmation(null)} actions={<>
        <DialogButton onClick={() => setConfirmation(null)}>Cancel</DialogButton>
        <DialogButton tone="primary" onClick={() => queueDownload(confirmation)}>Download</DialogButton>
      </>} />}
  </>;
}
