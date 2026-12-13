import { PauseIcon } from "@phosphor-icons/react/dist/ssr/Pause";
// Import only the Phosphor glyphs used here. The SSR variants also work in server components.
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { BookOpenTextIcon } from "@phosphor-icons/react/dist/ssr/BookOpenText";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { ChartBarIcon } from "@phosphor-icons/react/dist/ssr/ChartBar";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { CircleHalfIcon } from "@phosphor-icons/react/dist/ssr/CircleHalf";
import { CodeIcon } from "@phosphor-icons/react/dist/ssr/Code";
import { CompassIcon } from "@phosphor-icons/react/dist/ssr/Compass";
import { FileArrowUpIcon } from "@phosphor-icons/react/dist/ssr/FileArrowUp";
import { GithubLogoIcon } from "@phosphor-icons/react/dist/ssr/GithubLogo";
import { LinkSimpleIcon } from "@phosphor-icons/react/dist/ssr/LinkSimple";
import { ListIcon } from "@phosphor-icons/react/dist/ssr/List";
import { MinusCircleIcon } from "@phosphor-icons/react/dist/ssr/MinusCircle";
import { PlayIcon } from "@phosphor-icons/react/dist/ssr/Play";
import { SealCheckIcon } from "@phosphor-icons/react/dist/ssr/SealCheck";
import { ShuffleIcon } from "@phosphor-icons/react/dist/ssr/Shuffle";
import { TerminalWindowIcon } from "@phosphor-icons/react/dist/ssr/TerminalWindow";
import { WarningIcon } from "@phosphor-icons/react/dist/ssr/Warning";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";

const glyphs = {
  menu: ListIcon,
  close: XIcon,
  github: GithubLogoIcon,
  link: LinkSimpleIcon,
  theme: CircleHalfIcon,
  vision: CompassIcon,
  chart: ChartBarIcon,
  tour: BookOpenTextIcon,
  terminal: TerminalWindowIcon,
  proof: SealCheckIcon,
  code: CodeIcon,
  back: ArrowLeftIcon,
  next: ArrowRightIcon,
  out: ArrowUpRightIcon,
  expand: CaretDownIcon,
  play: PlayIcon,
  pause: PauseIcon,
  upload: FileArrowUpIcon,
  reset: ArrowCounterClockwiseIcon,
  remove: MinusCircleIcon,
  shuffle: ShuffleIcon,
  done: CheckCircleIcon,
  warning: WarningIcon,
};

export type GlyphName = keyof typeof glyphs;

// Tickerz sizes beside text, in standalone controls and at the start of phone menu rows.
const sizes = { sm: 16, md: 20, lg: 24 };

export default function Glyph({ name, size = "sm", fill = false, className = "" }: {
  name: GlyphName;
  size?: keyof typeof sizes;
  fill?: boolean;
  className?: string;
}) {
  const Icon = glyphs[name];
  return (
    <Icon size={sizes[size]} weight={fill ? "fill" : "regular"} aria-hidden="true" focusable="false"
      className={`inline-block shrink-0 align-middle ${className}`} />
  );
}
