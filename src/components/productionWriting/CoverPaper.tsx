import type { CSSProperties, ReactNode } from 'react';
import { COVER_PRESENTATIONS, coverTextMetrics, type CoverStyle } from '../../domain/productionWriting/coverPresentation';
import { ProjectImage } from '../common/ProjectImage';
import { WRITING_FONTS, type WritingBlockKind, type WritingFont } from '../../domain/productionWriting/document';
import { PHOTO_COVER_FIELD, photoCoverTextStart } from '../../domain/productionWriting/photoFrame';
import type { PhotoCoverPageLayout } from './PhotoCoverEditor';

const a4HeightToWidth = 297 / 210;
const pointSize = (points: number) => `${points / 595.28 * 100}cqw`;

export function CoverPaper({ styleId, font, logo, picture, photoLayout, children }: {
  styleId: CoverStyle;
  font: WritingFont;
  logo?: string;
  picture?: ReactNode;
  photoLayout?: PhotoCoverPageLayout;
  children?: ReactNode;
}) {
  const design = COVER_PRESENTATIONS[styleId];
  const metric = (kind: WritingBlockKind) => coverTextMetrics(design, kind);
  const spacing = (kind: WritingBlockKind) => pointSize(metric(kind).spaceAfter);
  const photoTextStart = photoLayout && photoCoverTextStart(photoLayout.frame);
  const start = photoLayout ? photoTextStart ?? 1.07 : design.start;
  const hideText = photoLayout && (photoLayout.editingFrame || !photoLayout.includesText);
  const placeholder = styleId === 'photo' && !picture ? PHOTO_COVER_FIELD : undefined;
  return <div data-cover-style={styleId} className="relative isolate aspect-[210/297] bg-white [container-type:inline-size]"
    style={{
      color: design.ink, fontFamily: WRITING_FONTS[font].family,
    }}>
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 aspect-[210/297]" style={{ backgroundColor: design.paper }}>
      {design.decoration.map(([x, y, width, height, tone]) => <div key={`${x}:${y}:${width}:${height}:${tone}`} className="absolute"
        style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%`, backgroundColor: design[tone] }} />)}
      {placeholder && <div className="absolute" style={{
        left: `${placeholder.x * 100}%`, top: `${placeholder.y * 100}%`, width: `${placeholder.width * 100}%`,
        height: `${placeholder.height * 100}%`, backgroundColor: design.tint,
      }} />}
      {photoTextStart !== undefined && !hideText && <div className="absolute h-px"
        style={{ left: `${design.left * 100}%`, right: `${design.right * 100}%`,
          top: `${(photoTextStart - .020) * 100}%`, backgroundColor: design.rule }} />}
      {logo && <ProjectImage imageRef={logo} alt="" className="absolute top-[6.5%] h-[4%] w-[22%] object-contain object-right"
        style={{ right: `${design.right * 100}%` }} />}
    </div>
    {picture && <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[210/297]">{picture}</div>}
    <div className={`cover-paper-content${hideText ? ' hidden' : ''}`} style={{
      paddingTop: `${start * a4HeightToWidth * 100}cqw`,
      paddingInlineStart: `${design.left * 100}cqw`,
      paddingInlineEnd: `${design.right * 100}cqw`,
      paddingBottom: '18cqw',
      '--cover-accent': design.accent,
      '--cover-heading': pointSize(metric('heading').size),
      '--cover-subheading': pointSize(metric('subheading').size),
      '--cover-body': pointSize(metric('paragraph').size),
      '--cover-heading-gap': spacing('heading'),
      '--cover-subheading-gap': spacing('subheading'),
      '--cover-body-gap': spacing('paragraph'),
    } as CSSProperties}>{children}</div>
  </div>;
}
