import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { openPrintPreview, type PrintPreview, type PrintPreviewSource } from '../../utils/pdf/printPreview';
import type { PacketPage } from '../../domain/printing/pageLayout';
import { useLanguage } from '../../i18n/LanguageContext';
import { sourcePageKey } from '../../domain/printing/pageArrangement';

type PreviewPages = { pageMap?: PacketPage[]; removedPages?: PacketPage[] };
export type PreviewInput = Uint8Array | ({ bytes: Uint8Array } & PreviewPages);

const previewKey = (page?: PacketPage) => page?.source ? sourcePageKey(page.source)
  : page && JSON.stringify([page.section, page.sectionPage]);

export function usePrintPreview(getBytes: () => Promise<PreviewInput>, revision: object, initialSection?: string) {
  const { t } = useLanguage();
  const [document, setDocument] = useState<PrintPreviewSource & PreviewPages & { revision: object }>();
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<PrintPreview>();
  // Keep the page identity while regenerating the same sheet. Unmounting
  // a focused scale input before blur would discard the user's draft.
  const [renderedPage, setRenderedPage] = useState<PacketPage>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const latestBytes = useRef(getBytes);
  const firstSection = useRef(initialSection);
  const currentPage = useRef({ number: 1, key: undefined as string | undefined });
  useLayoutEffect(() => { latestBytes.current = getBytes; }, [getBytes]);

  useEffect(() => {
    let active = true;
    let opened: PrintPreviewSource | undefined;
    const timer = window.setTimeout(async () => {
      setError('');
      setDocument(undefined);
      setPreview(undefined);
      try {
        const pdf = await latestBytes.current();
        if (!active) return;
        const { pageMap, removedPages } = pdf instanceof Uint8Array ? {} : pdf;
        opened = await openPrintPreview(pdf instanceof Uint8Array ? pdf : pdf.bytes);
        if (!active) {
          await opened.close();
          return;
        }
        const remembered = currentPage.current.key;
        const initial = firstSection.current
          ? pageMap?.findIndex((item) => item.section === firstSection.current)
          : remembered ? pageMap?.findIndex((item) => previewKey(item) === remembered) : undefined;
        firstSection.current = undefined;
        const nextPage = initial !== undefined && initial >= 0 ? initial + 1 : Math.min(currentPage.current.number, opened.pages);
        currentPage.current = { number: nextPage, key: previewKey(pageMap?.[nextPage - 1]) };
        setPage(nextPage);
        setDocument({ ...opened, pageMap, removedPages, revision });
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : t('shell.export.previewFailed'));
      }
    }, 140);
    return () => {
      active = false;
      window.clearTimeout(timer);
      void opened?.close();
    };
  }, [revision, retry, t]);

  useEffect(() => {
    if (!document) return;
    let active = true;
    void document.render(page).then((image) => {
      if (active) {
        setRenderedPage(document.pageMap?.[page - 1]);
        setPreview(image);
      }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : t('shell.export.pagePreviewFailed'));
    });
    return () => { active = false; };
  }, [document, page, t]);

  return {
    preview, renderedPage, error, page, pages: document?.pages, pageMap: document?.pageMap, removedPages: document?.removedPages,
    isCurrent: document?.revision === revision,
    navigate: (target: number) => {
      if (target === page) return;
      currentPage.current = { number: target, key: previewKey(document?.pageMap?.[target - 1]) };
      setRenderedPage(undefined);
      setPreview(undefined);
      setPage(target);
    },
    refresh: () => setRetry((current) => current + 1),
  };
}
