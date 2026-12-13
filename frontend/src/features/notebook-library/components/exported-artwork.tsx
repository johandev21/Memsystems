import type { ReactNode } from "react";
import { LibraryNotebookIcon } from "./library-notebook-icon";
import type { CoverVariants } from "../model/types";
import { coverSrcSet, primaryCoverUrl } from "../model/artwork-assets";

const FOLDER_BACK_PATH =
  "M0 150.5L0 19.5Q0 5.5 13.94 5.5L77.77 5.5Q87.73 5.5 94.92 12.42L105.14 22.25Q112.33 29.167 122.29 29.167L222.07 29.167Q238 29.167 238 45.167L238 150.5Z";
const FOLDER_FRONT_PATH =
  "M7.95 0Q0 0 0 8L0 15.5A16 16 0 0 0 15.9 31.5L221.6 31.5A16 16 0 0 0 237.5 15.5L237.5 -28.5Q237.5 -44.5 221.6 -44.5L59.33 -44.5Q49.39 -44.5 49.39 -34.5L49.39 -8Q49.39 0 41.44 0Z";
const FOLDER_FRONT_PATH_EMPTY =
  "M8 0Q0 0 0 8L0 109A16 16 0 0 0 16 125L223 125A16 16 0 0 0 239 109L239 8Q239 0 231 0Z";

function CoverFill({
  url,
  sizes,
  srcSet,
  priority = false,
}: {
  url: string;
  sizes?: string;
  srcSet?: string;
  priority?: boolean;
}) {
  return (
    <span className="absolute inset-0">
      <img
        src={url}
        srcSet={srcSet}
        sizes={sizes}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="absolute inset-0 size-full object-cover"
        fetchPriority={priority ? "high" : undefined}
        loading={priority ? "eager" : "lazy"}
        decoding="sync"
      />
    </span>
  );
}

function NotebookCoverSrcSet({ coverVariants }: { coverVariants?: CoverVariants | null }) {
  return coverSrcSet(coverVariants, ["w240", "w480"]);
}

const FOLDER_COVER_SRCSET = (variants: CoverVariants | null) =>
  coverSrcSet(variants, ["w240", "w480"]);

const SMALL_FOLDER_COVER_SRCSET = (variants: CoverVariants | null) =>
  coverSrcSet(variants, ["w240"]);

export function EmptyFolderArtwork({ title, titleFontSize, titleSlot }: { title: string; titleFontSize: number; titleSlot?: ReactNode }) {
  return (
    <span className="box-border w-64 h-[180.5px] relative block shrink-0 z-5">
      <span className="box-border w-64 h-[180.5px] absolute left-0 top-0 z-0">
        <svg
          viewBox="0 5.5 238 159.5"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          className="box-border w-64 h-[171px] absolute left-0 top-0 overflow-visible z-0"
        >
          <path
            d={FOLDER_BACK_PATH}
            fill="var(--notebook-folder-back)"
          ></path>
        </svg>
        <svg
          viewBox="0 0 239 125"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          data-folder-layer="front"
          className="box-border w-64 h-[134px] absolute left-0 top-[46.5px] overflow-visible z-1"
        >
          <path
            d={FOLDER_FRONT_PATH_EMPTY}
            fill="var(--notebook-folder-front)"
          ></path>
        </svg>
      </span>
      <span data-folder-layer="title" className="library-artwork__folder-title text-(length:--artwork-title-size)/[42px] box-border absolute left-[65.5px] top-[114.5px] text-(--notebook-folder-title) font-sans font-medium text-left whitespace-nowrap z-1" style={{ "--artwork-title-size": `${titleFontSize}px` } as React.CSSProperties}>
        {titleSlot ?? title}
      </span>
    </span>
  );
}

export function SingleFolderArtwork({
  title,
  titleFontSize,
  titleSlot,
  covers,
  priority,
}: {
  title: string;
  titleFontSize: number;
  titleSlot?: ReactNode;
  covers: (CoverVariants | null)[];
  priority?: boolean;
}) {
  const cover = primaryCoverUrl(covers[0]);
  return (
    <span className="box-border w-64 h-[180.5px] relative block shrink-0 z-4">
      <span className="box-border w-64 h-[180.5px] absolute left-0 top-0 z-0">
        <svg
          viewBox="0 5.5 238 159.5"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          className="box-border w-64 h-[171px] absolute left-0 top-0 overflow-visible z-0"
        >
          <path
            d={FOLDER_BACK_PATH}
            fill="var(--notebook-folder-back)"
          ></path>
        </svg>
        <span data-folder-layer="cover" className="box-border w-[196px] h-[114.5px] absolute left-[30px] top-[53.5px] rounded-md overflow-hidden z-2 bg-(--notebook-empty-cover)">
          {cover ? <CoverFill url={cover} sizes="196px" srcSet={FOLDER_COVER_SRCSET(covers[0])} priority={priority} /> : null}
        </span>
        <svg
          viewBox="0 -44.5 237.5 76"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          data-folder-layer="front"
          className="box-border w-64 h-[81.5px] absolute left-0 top-[99px] overflow-visible z-3"
        >
          <path
            d={FOLDER_FRONT_PATH}
            fill="var(--notebook-folder-front)"
          ></path>
        </svg>
      </span>
      <span data-folder-layer="title" className="library-artwork__folder-title text-(length:--artwork-title-size)/[42px] box-border absolute left-[65.5px] top-[114.5px] text-(--notebook-folder-title) font-sans font-medium text-left whitespace-nowrap z-1" style={{ "--artwork-title-size": `${titleFontSize}px` } as React.CSSProperties}>
        {titleSlot ?? title}
      </span>
    </span>
  );
}

export function DoubleFolderArtwork({
  title,
  titleFontSize,
  titleSlot,
  covers,
  priority,
}: {
  title: string;
  titleFontSize: number;
  titleSlot?: ReactNode;
  covers: (CoverVariants | null)[];
  priority?: boolean;
}) {
  const firstCover = primaryCoverUrl(covers[0]);
  const secondCover = primaryCoverUrl(covers[1]);
  return (
    <span className="box-border w-64 h-[180.5px] relative block shrink-0 z-6">
      <span className="box-border w-64 h-[180.5px] absolute left-0 top-0 z-0">
        <svg
          viewBox="0 5.5 238 159.5"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          className="box-border w-64 h-[171px] absolute left-0 top-0 overflow-visible z-0"
        >
          <path
            d={FOLDER_BACK_PATH}
            fill="var(--notebook-folder-back)"
          ></path>
        </svg>
        <span data-folder-layer="cover" className="box-border w-[96.5px] h-[114.5px] absolute left-[30px] top-[53.5px] rounded-md overflow-hidden z-2 bg-(--notebook-empty-cover)">
          {firstCover ? <CoverFill url={covers[0]?.w240 ?? firstCover} sizes="96.5px" srcSet={SMALL_FOLDER_COVER_SRCSET(covers[0])} priority={priority} /> : null}
        </span>
        <span data-folder-layer="cover" className="box-border w-[96.5px] h-[114.5px] absolute left-[129.5px] top-[53.5px] rounded-md overflow-hidden z-3 bg-(--notebook-empty-cover)">
          {secondCover ? <CoverFill url={covers[1]?.w240 ?? secondCover} sizes="96.5px" srcSet={SMALL_FOLDER_COVER_SRCSET(covers[1])} priority={priority} /> : null}
        </span>
        <svg
          viewBox="0 -44.5 237.5 76"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          data-folder-layer="front"
          className="box-border w-64 h-[81.5px] absolute left-0 top-[99px] overflow-visible z-4"
        >
          <path
            d={FOLDER_FRONT_PATH}
            fill="var(--notebook-folder-front)"
          ></path>
        </svg>
      </span>
      <span data-folder-layer="title" className="library-artwork__folder-title text-(length:--artwork-title-size)/[42px] box-border absolute left-[65.5px] top-[114.5px] text-(--notebook-folder-title) font-sans font-medium text-left whitespace-nowrap z-1" style={{ "--artwork-title-size": `${titleFontSize}px` } as React.CSSProperties}>
        {titleSlot ?? title}
      </span>
    </span>
  );
}

export function ManyFolderArtwork({
  title,
  titleFontSize,
  titleSlot,
  covers,
  extraCount,
  priority,
}: {
  title: string;
  titleFontSize: number;
  titleSlot?: ReactNode;
  covers: (CoverVariants | null)[];
  extraCount: number;
  priority?: boolean;
}) {
  const firstCover = primaryCoverUrl(covers[0]);
  const secondCover = primaryCoverUrl(covers[1]);
  return (
    <span className="box-border w-64 h-[180.5px] relative block shrink-0 z-3">
      <span className="box-border w-64 h-[180.5px] absolute left-0 top-0 z-0">
        <svg
          viewBox="0 5.5 238 159.5"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          className="box-border w-64 h-[171px] absolute left-0 top-0 overflow-visible z-0"
        >
          <path
            d={FOLDER_BACK_PATH}
            fill="var(--notebook-folder-back)"
          ></path>
        </svg>
        <span data-folder-layer="cover" className="box-border w-[72px] h-[114.5px] absolute left-[30px] top-[53.5px] rounded-md overflow-hidden z-2 bg-(--notebook-empty-cover)">
          {firstCover ? <CoverFill url={covers[0]?.w240 ?? firstCover} sizes="72px" srcSet={SMALL_FOLDER_COVER_SRCSET(covers[0])} priority={priority} /> : null}
        </span>
        <span data-folder-layer="cover" className="box-border w-[72px] h-[114.5px] absolute left-[106px] top-[53.5px] rounded-md overflow-hidden z-3 bg-(--notebook-empty-cover)">
          {secondCover ? <CoverFill url={covers[1]?.w240 ?? secondCover} sizes="72px" srcSet={SMALL_FOLDER_COVER_SRCSET(covers[1])} priority={priority} /> : null}
        </span>
        <span data-folder-layer="cover" className="box-border w-[44px] h-[88px] absolute left-[182px] top-[53.5px] bg-(--notebook-overflow-surface) rounded-md overflow-hidden z-4">
          <span className="text-base/[24px] box-border absolute left-[21px] top-3 text-(--notebook-overflow-foreground) font-sans font-medium text-left whitespace-nowrap z-0">
            {extraCount}
          </span>
          <span className="text-xs/[16px] box-border absolute left-[12.5px] top-4 text-(--notebook-overflow-foreground) font-sans font-medium text-left whitespace-nowrap z-1">
            +
          </span>
        </span>
        <svg
          viewBox="0 -44.5 237.5 76"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          data-folder-layer="front"
          className="box-border w-64 h-[81.5px] absolute left-0 top-[99px] overflow-visible z-5"
        >
          <path
            d={FOLDER_FRONT_PATH}
            fill="var(--notebook-folder-front)"
          ></path>
        </svg>
      </span>
      <span data-folder-layer="title" className="library-artwork__folder-title text-(length:--artwork-title-size)/[42px] box-border absolute left-[65.5px] top-[114.5px] text-(--notebook-folder-title) font-sans font-medium text-left whitespace-nowrap z-1" style={{ "--artwork-title-size": `${titleFontSize}px` } as React.CSSProperties}>
        {titleSlot ?? title}
      </span>
    </span>
  );
}

function NotebookCoverLabel({
  title,
  icon,
  titleSlot,
}: {
  title: string;
  icon?: string;
  titleSlot?: ReactNode;
}) {
  return (
    <span className="box-border w-fit max-w-[calc(100%_-_12px)] h-fit absolute left-1.5 top-[94.5px] flex flex-row gap-1.5 px-2 py-0 justify-start items-center bg-(--notebook-label-surface) rounded-md z-0">
      <LibraryNotebookIcon name={icon} />
      <span className="min-w-0 text-base/[42px] box-border text-(--notebook-label-foreground) font-sans font-medium text-left whitespace-nowrap">
        {titleSlot ?? title}
      </span>
    </span>
  );
}

export function CoveredNotebookArtwork({
  title,
  icon,
  coverUrl,
  coverVariants,
  titleSlot,
  hideLabel,
  priority,
}: {
  title: string;
  icon?: string;
  coverUrl: string;
  coverVariants?: CoverVariants | null;
  titleSlot?: ReactNode;
  hideLabel?: boolean;
  priority?: boolean;
}) {
  const resolvedUrl = primaryCoverUrl(coverVariants) ?? coverUrl;
  return (
    <span
      className="box-border w-64 h-[147px] relative block shrink-0 library-notebook-surface rounded-xl overflow-hidden z-0"
    >
      <CoverFill url={resolvedUrl} sizes="256px" srcSet={NotebookCoverSrcSet({ coverVariants })} priority={priority} />
      {hideLabel ? null : <NotebookCoverLabel title={title} icon={icon} titleSlot={titleSlot} />}
    </span>
  );
}

export function EmptyNotebookArtwork({
  title,
  icon,
  titleSlot,
  hideLabel,
}: {
  title: string;
  icon?: string;
  titleSlot?: ReactNode;
  hideLabel?: boolean;
}) {
  return (
    <span className="box-border w-64 h-[147px] relative block shrink-0 bg-(--notebook-empty-cover) library-notebook-surface rounded-xl overflow-hidden z-1">
      {hideLabel ? null : <NotebookCoverLabel title={title} icon={icon} titleSlot={titleSlot} />}
    </span>
  );
}
