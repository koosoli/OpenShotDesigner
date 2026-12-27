import { useCallback, useEffect, useRef, useState } from 'react';
import { Users } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { useDialogs } from '../dialog/DialogProvider';
import { useDismiss } from '../common/useDismiss';
import { useLanguage } from '../../i18n/LanguageContext';
import { configuredRelay, inviteLink, isLocalCollaborationPage, isPeerInvite, parseInvite, ticketExpiry } from '../../collaboration/invite';

export function CollaborationMenu() {
  const { collaboration } = useFloorPlan();
  const { closeDashboard } = useWorkspaceUI();
  const { confirm } = useDialogs();
  const { t } = useLanguage();
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.hash.slice(1)).has('collab'));
  const [relay, setRelay] = useState(configuredRelay() ?? (isLocalCollaborationPage() ? 'ws://127.0.0.1:1234' : ''));
  const relayAvailable = isLocalCollaborationPage() || !!configuredRelay();
  const [useRelay, setUseRelay] = useState(false);
  const [creationKey, setCreationKey] = useState('');
  const [link, setLink] = useState(() => new URLSearchParams(window.location.hash.slice(1)).has('collab') ? window.location.href : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const invitationRef = useRef<HTMLInputElement>(null);
  useEffect(() => { invitationRef.current?.focus(); }, [collaboration.invite]);
  useEffect(() => {
    const invitation = () => {
      if (new URLSearchParams(window.location.hash.slice(1)).has('collab')) {
        setLink(window.location.href);
        setOpen(true);
        closeDashboard();
      }
    };
    invitation();
    window.addEventListener('hashchange', invitation);
    return () => window.removeEventListener('hashchange', invitation);
  }, [closeDashboard]);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, useCallback(() => { setOpen(false); setCreationKey(''); }, []), ref);
  const state = collaboration.status;
  const label = state?.error ? t('collab.needsAttention') : !collaboration.active ? t('collab.collaborate') : !state?.ready ? t('collab.waitingDocument') :
    !state.connected ? (state.pending ? t('collab.offline') : t('collab.reconnecting')) : state.transport === 'webrtc' && state.peers < 2 ? t('collab.waitingParticipants') : state.pending ? t('collab.sending') : t('collab.livePeers', { count: Math.max(0, state.peers - 1) });
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError(null); setCopied(false);
    try { await action(); closeDashboard(); }
    catch (err) { setError(err instanceof Error ? err.message : t('collab.couldNotStart')); }
    finally { setBusy(false); }
  };
  return <div className="relative shrink-0" ref={ref}>
    <button type="button" aria-expanded={open} aria-label={t('collab.live')} title={label} onClick={() => { if (open) setCreationKey(''); setOpen((value) => !value); }}
      className="flex items-center gap-1 rounded-lg border border-line px-1 sm:px-2 py-1.5 text-xs text-ink">
      <Users className="w-4 h-4" /><span className="sr-only 2xl:not-sr-only" role="status">{label}</span>
    </button>
    {open && <section aria-label={t('collab.preview')} className="fixed right-3 top-16 z-50 w-80 max-w-[90vw] max-h-[80vh] overflow-y-auto space-y-3 rounded-xl border border-line bg-surface p-4 text-xs text-ink shadow-2xl">
      <p className="font-semibold">{t('collab.livePreview')}</p>
      {(error || state?.error) && <p role="alert" className="text-red-600 dark:text-red-300">{error ?? state?.error}</p>}
      {collaboration.active ? <div className="space-y-2 rounded-lg border border-line p-3">
        <p role="status">{label}</p>
        {state?.scope === 'plan' && <p>{t('collab.olderPlan')}</p>}
        <label className="block">{t('collab.invitationLink')}<input ref={invitationRef} aria-label={t('collab.invitationLink')} className="mt-1 w-full rounded border border-line p-2 bg-surface-sunken" readOnly value={inviteLink(collaboration.invite!)} onFocus={(e) => e.target.select()} /></label>
        <button type="button" className="rounded bg-accent px-3 py-2 text-white" onClick={() => {
          void (async () => {
            try {
              await navigator.clipboard.writeText(inviteLink(collaboration.invite!));
              setCopied(true);
            } catch {
              invitationRef.current?.focus(); invitationRef.current?.select();
              setError(t('collab.clipboardUnavailable'));
            }
          })();
        }}>{copied ? t('collab.copied') : t('collab.copyInvite')}</button>
        <button type="button" className="ml-2 rounded border border-line px-3 py-2" onClick={collaboration.leave}>{t('collab.leave')}</button>
      </div> : <div className="space-y-2 rounded-lg border border-line p-3">
        <p>{t('collab.shareWhole')}</p>
        <p>{useRelay ? t('collab.relayPrivacy') : t('collab.directPrivacy')}</p>
        <button type="button" disabled={busy || (useRelay && !relayAvailable)} className="rounded bg-accent px-3 py-2 text-white disabled:opacity-50" onClick={() => void run(async () => { try { if (useRelay) await collaboration.start(relay, creationKey); else await collaboration.startDirect(); } finally { setCreationKey(''); } })}>{t('collab.start')}</button>
      </div>}
      <p>{t('collab.startShare')}</p>
      <p>{state?.scope === 'plan' ? t('collab.olderInvite') : t('collab.sharesAll')}</p>
      <p>{t('collab.imagesExcluded')}</p>
      <details>
        <summary className="cursor-pointer font-medium">{t('collab.howTo')}</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>{t('collab.how1')}</li>
          <li>{t('collab.how2')}</li>
          <li>{t('collab.how3')}</li>
          <li>{t('collab.how4')}</li>
        </ol>
        <p className="mt-2">{t('collab.networkNote')}</p>
      </details>
      {isLocalCollaborationPage() && <p>{t('collab.localTest')}</p>}
      {collaboration.active ? <>
        {state?.connected && !state.pending && state.transport !== 'webrtc' && <p>{t('collab.relayReceived')}</p>}
        {state?.connected && !state.pending && state.transport === 'webrtc' && state.peers > 1 && <p>{t('collab.checkedReceived')}</p>}
        {state?.transport === 'webrtc' && state.peers < 2 && <p>{t('collab.shareKeepOpen')}</p>}
        {!state?.ready && <p>{t('collab.waitingNote')}</p>}
        {state?.reconciled && <p>{t('collab.reconciled')}</p>}
        {!state?.cached && <p>{t('collab.recoveryUnavailable')}</p>}
        <p>{state?.transport === 'webrtc' ? t('collab.leavingWebrtc') : t('collab.leavingRelay')}</p>
        {collaboration.invite?.ticket && <p>{t('collab.expires', { time: new Date(ticketExpiry(collaboration.invite.ticket)).toLocaleString() })}</p>}
      </> : <>
        <details>
          <summary className="cursor-pointer">{t('collab.privateRelay')}</summary>
          <div className="mt-2 space-y-2">
            <label className="flex items-center gap-2"><input type="checkbox" checked={useRelay} disabled={!relayAvailable} onChange={(e) => setUseRelay(e.target.checked)} />{t('collab.useRelay')}</label>
            {!relayAvailable && <p>{t('collab.relayNotConfigured')}</p>}
            <label className="block">{t('collab.relayAddress')}<input aria-label={t('collab.relayAddress')} readOnly={!isLocalCollaborationPage()} className="mt-1 w-full rounded border border-line p-2 bg-surface-sunken" value={relay} onChange={(e) => { setRelay(e.target.value); setUseRelay(true); }} /></label>
            <label className="block">{t('collab.relayKey')}<input type="password" autoComplete="off" aria-label={t('collab.relayKeyShort')} className="mt-1 w-full rounded border border-line p-2 bg-surface-sunken" value={creationKey} onChange={(e) => { setCreationKey(e.target.value); setUseRelay(true); }} /></label>
            <p>{t('collab.relayKeyNote')}</p>
          </div>
        </details>
        <label className="block">{t('collab.joinInvitation')}<input aria-label={t('collab.joinInvitation')} className="mt-1 w-full rounded border border-line p-2 bg-surface-sunken" value={link} onChange={(e) => setLink(e.target.value)} /></label>
        <button type="button" disabled={busy || !link} className="rounded border border-line px-3 py-2 disabled:opacity-50" onClick={() => void run(async () => {
          const invite = parseInvite(link);
          const message = isPeerInvite(invite) ? t('collab.joinPeerMessage') : t('collab.joinRelayMessage', { relay: (invite as { relay: string }).relay });
          if (await confirm({ title: t('collab.joinShared'), message, confirmLabel: t('collab.join') })) await collaboration.join(invite);
        })}>{t('collab.join')}</button>
      </>}
    </section>}
  </div>;
}
