import Link from 'next/link';
import {
  HOME_CLOSING,
  HOME_CONVERT,
  HOME_GONE,
  HOME_HERO,
  HOME_LOCK_NOTE,
  HOME_TOOLS,
  type HomeTool,
} from '@/lib/home-page';
import { HOME_SCENES, type SceneName } from '@/lib/home-story/scenes';
import { SEARCH_TERM, SEARCHED_LINES } from '@/lib/home-story/words';
import { ALL_TOOLS } from '@/lib/tools';
import type { ToolId } from '@/lib/tool-limits';
import { toolPath } from '@/lib/solutions-pages';
import { PRIMARY_PILL } from '@/components/marketing/marketingStyles';
import HomeStage from '@/components/marketing/home/HomeStage';

const TEXT_LINK =
  'inline-flex min-h-11 items-center text-[17px] font-semibold whitespace-nowrap underline decoration-current/35 decoration-[1.5px] underline-offset-[5px] transition-colors hover:decoration-current focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2';
const ON_WHITE = 'focus-visible:outline-focus-ring';
const ON_BLUE = 'focus-visible:outline-on-brand';

const SCENE_TEXT =
  'grid justify-items-start gap-1 text-[20px] leading-[1.28] font-medium tracking-[-0.018em] text-pretty min-[821px]:text-[clamp(20px,1.75vw,27px)]';

type Place = 'top-left' | 'bottom-left' | 'bottom-right';

const AT_BOTTOM = 'bottom-[clamp(26px,6vh,60px)] left-(--home-edge) max-w-[86vw]';
const PLACES: Record<Place, string> = {
  'top-left': `${AT_BOTTOM} min-[821px]:top-[clamp(96px,15vh,150px)] min-[821px]:bottom-auto min-[821px]:max-w-[min(300px,19.5vw)]`,
  'bottom-left': `${AT_BOTTOM} min-[821px]:max-w-[min(430px,30vw)]`,
  'bottom-right': `${AT_BOTTOM} min-[821px]:right-(--home-edge) min-[821px]:left-auto min-[821px]:max-w-[min(430px,30vw)]`,
};
const IN_PLACE = 'absolute stageless:static stageless:mt-8 stageless:max-w-[640px]';

/** The home page's story: one sheet of paper that goes through each tool as the page is scrolled. */
export default function HomeStory() {
  return (
    // Pulled up under the nav bar, which leaves its own height above the page.
    <div data-home-story className="relative isolate -mt-20">
      <HomeStage />
      <div className="relative -mt-[100lvh] stageless:mt-0">
        <HeroScene />
        <ToolScene name="merge" tool={HOME_TOOLS.merge} place="top-left" />
        <ToolScene name="split" tool={HOME_TOOLS.split} place="bottom-right" />
        <ToolScene name="compress" tool={HOME_TOOLS.compress} place="bottom-left" />
        <ToolScene name="image" tool={HOME_TOOLS.image} place="bottom-left" narrower />
        <VideoScene />
        <ConvertScene />
        <FindScene />
        <LockScene />
        <GoneScene />
        <CloseScene />
      </div>
    </div>
  );
}

type SceneProps = { name: SceneName; title?: string; onBlue?: boolean; children: React.ReactNode };

/** One screen that stays pinned while the stage behind it plays the scene. */
function Scene({ name, title, onBlue = false, children }: SceneProps) {
  const scroll = HOME_SCENES.find((scene) => scene.name === name)?.scroll;
  return (
    <section
      data-scene={name}
      style={{ '--scene-scroll': scroll } as React.CSSProperties}
      className={`h-[calc(100lvh*(1+var(--scene-scroll)))] motion-reduce:h-lvh stageless:h-auto ${onBlue ? 'text-on-brand stageless:bg-brand-strong' : ''}`}
    >
      <div className="sticky top-0 h-svh overflow-clip stageless:static stageless:h-auto stageless:px-(--home-edge) stageless:py-20">
        {title && (
          // The stage shows the scene's word; without it the heading takes that part.
          <h2
            className={`sr-only stageless:not-sr-only stageless:text-[clamp(56px,11vw,168px)] stageless:leading-[0.92] stageless:font-[760] stageless:tracking-[-0.055em] ${onBlue ? '' : 'stageless:text-brand-strong'}`}
          >
            {title}
          </h2>
        )}
        {children}
      </div>
    </section>
  );
}

function ToolLinks({ tools, tone = ON_WHITE }: { tools: ToolId[]; tone?: string }) {
  return (
    <span className="flex flex-wrap gap-x-6">
      {ALL_TOOLS.filter((tool) => tools.some((id) => id === tool.id)).map((tool) => (
        <Link key={tool.id} href={toolPath(tool.id)} className={`${TEXT_LINK} ${tone}`}>
          Open {tool.title}
        </Link>
      ))}
    </span>
  );
}

function HeroScene() {
  return (
    <Scene name="hero">
      <div className="absolute inset-x-(--home-edge) bottom-[clamp(28px,6vh,64px)] grid items-end gap-[18px] min-[821px]:grid-cols-[minmax(0,1fr)_minmax(0,360px)] min-[821px]:gap-10 stageless:static stageless:pt-20">
        <h1 className="max-w-[8.6em] text-[clamp(42px,13.4vw,84px)] leading-[0.93] font-[680] tracking-[-0.052em] text-balance text-ink min-[821px]:text-[clamp(46px,min(8.1vw,15.5vh),148px)]">
          {HOME_HERO.title}
        </h1>
        <div className="grid gap-5 min-[821px]:pb-[0.5vw]">
          <p className="text-base leading-[1.45] text-ink-secondary min-[821px]:text-lg">{HOME_HERO.lede}</p>
          <p className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/solutions" className={PRIMARY_PILL}>
              Choose a file
            </Link>
            <Link href="/#tools" className={`${TEXT_LINK} ${ON_WHITE}`}>
              See all {ALL_TOOLS.length} tools
            </Link>
          </p>
        </div>
      </div>
    </Scene>
  );
}

type ToolSceneProps = { name: SceneName; tool: HomeTool; place: Place; narrower?: boolean };

function ToolScene({ name, tool, place, narrower = false }: ToolSceneProps) {
  return (
    <Scene name={name} title={tool.title}>
      <div className={`${SCENE_TEXT} ${IN_PLACE} ${PLACES[place]}`}>
        <p className={narrower ? 'min-[821px]:max-w-[24vw] stageless:max-w-none' : undefined}>{tool.text}</p>
        <ToolLinks tools={tool.tools} />
      </div>
    </Scene>
  );
}

function VideoScene() {
  const { title, text, tools } = HOME_TOOLS.video;
  return (
    <Scene name="video" title={title}>
      <div
        data-video-text
        className={`${SCENE_TEXT} ${IN_PLACE} ${PLACES['top-left']} rounded-card transition-opacity duration-200 data-[covered]:focus-within:bg-surface data-[covered]:focus-within:outline-12 data-[covered]:focus-within:outline-surface data-[covered]:not-focus-within:pointer-events-none data-[covered]:not-focus-within:opacity-0`}
      >
        <p>{text}</p>
        <ToolLinks tools={tools} />
      </div>
    </Scene>
  );
}

function ConvertScene() {
  const { title, toPdf, toWord } = HOME_CONVERT;
  const side = 'grid w-[47%] max-w-[300px] content-start justify-items-start gap-1 transition-colors duration-300 data-[resting]:text-ink-muted stageless:w-auto';
  return (
    <Scene name="convert" title={title}>
      <div
        className={`${SCENE_TEXT} absolute inset-x-(--home-edge) bottom-[clamp(26px,6vh,60px)] flex! justify-between gap-x-3 text-[17px]! min-[821px]:text-[clamp(18px,1.75vw,27px)]! stageless:static stageless:mt-8 stageless:justify-start stageless:min-[821px]:gap-x-16`}
      >
        <div data-to-pdf className={side}>
          <p>{toPdf.text}</p>
          <ToolLinks tools={[toPdf.tool]} />
        </div>
        <div data-to-word className={side}>
          <p>{toWord.text}</p>
          <ToolLinks tools={[toWord.tool]} />
        </div>
      </div>
    </Scene>
  );
}

function FindScene() {
  const { title, text, tools } = HOME_TOOLS.find;
  return (
    <Scene name="find" title={title}>
      <div className="absolute bottom-[clamp(26px,7vh,70px)] left-1/2 w-[min(780px,calc(100vw-2*var(--home-edge)))] -translate-x-1/2 rounded-[18px] border border-border-strong bg-surface px-[22px] pt-4 pb-2.5 stageless:static stageless:mt-8 stageless:translate-x-0">
        <div aria-hidden="true" className="flex items-center gap-3.5 border-b border-border pb-3 text-[21px] tracking-[-0.02em] text-ink min-[821px]:text-[26px]">
          <svg viewBox="0 0 24 24" className="w-6 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5 21 21" />
          </svg>
          <span data-typed className="flex-1 font-[560]">
            {SEARCH_TERM}
          </span>
          <span data-found className="text-[17px] tracking-normal text-ink-secondary tabular-nums">
            {SEARCHED_LINES.length} of {SEARCHED_LINES.length}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 pt-1 text-base text-ink-secondary">
          <p>{text}</p>
          <ToolLinks tools={tools} tone={`${ON_WHITE} text-ink`} />
        </div>
      </div>
    </Scene>
  );
}

function LockScene() {
  const { title, text, tools } = HOME_TOOLS.lock;
  return (
    <Scene name="lock" title={title} onBlue>
      <div className={`${SCENE_TEXT} ${IN_PLACE} ${PLACES['bottom-left']}`}>
        <p>{text}</p>
        <ToolLinks tools={tools} tone={ON_BLUE} />
      </div>
      <p className="absolute right-(--home-edge) bottom-[clamp(38px,calc(6vh+12px),72px)] max-w-[280px] text-lg leading-[1.28] font-medium hidden min-[821px]:block stageless:static stageless:mt-4 stageless:block">
        {HOME_LOCK_NOTE}
      </p>
    </Scene>
  );
}

function GoneScene() {
  return (
    <Scene name="gone" title={HOME_GONE.title}>
      <div className={`${SCENE_TEXT} ${IN_PLACE} ${PLACES['bottom-left']}`}>
        <p>{HOME_GONE.text}</p>
        <Link href="/security" className={`${TEXT_LINK} ${ON_WHITE}`}>
          {HOME_GONE.action}
        </Link>
      </div>
    </Scene>
  );
}

function CloseScene() {
  return (
    <Scene name="close">
      <div className="absolute bottom-[clamp(28px,7vh,72px)] left-(--home-edge) grid justify-items-start gap-[18px] stageless:static">
        <h2 className="text-[clamp(52px,9.4vw,170px)] leading-[0.88] font-[720] tracking-[-0.055em] text-ink">{HOME_CLOSING.title}</h2>
        <p className="text-[clamp(19px,1.6vw,24px)] text-ink-secondary">{HOME_CLOSING.lede}</p>
        <Link href="/solutions" className={PRIMARY_PILL}>
          Choose a file
        </Link>
      </div>
    </Scene>
  );
}
