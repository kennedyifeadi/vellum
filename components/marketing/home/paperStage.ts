import {
  CanvasTexture,
  Color,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  VideoTexture,
  WebGLRenderer,
  type Texture,
} from 'three';
import { STAGE_HEIGHT, type Picture, type SheetPose, type StagePose } from '@/lib/home-story/poses';
import { createShadowMaterial, createSheetMaterial, SHADOW_SPREAD } from '@/components/marketing/home/paperMaterials';
import { createPaperPixels, MARK_UNITS } from '@/components/marketing/home/paperPixels';
import { printBlank, printMark, printPadlock, PRINTS } from '@/components/marketing/home/paperPrints';

const FIELD_OF_VIEW = 28;
const MAX_PIXEL_RATIO = 2;
const SHEET_SEGMENTS = [40, 96] as const;
const OFF_STAGE = 13;
const VISIBLE_OPACITY = 0.01;
const PADLOCK_SCALE = 0.27;
const NARROW_DETAIL = 0.66;

const PICTURE_FILES: Partial<Record<Picture, string>> = {
  photo1: '/home/photo-1.webp',
  photo2: '/home/photo-2.webp',
  photo3: '/home/photo-3.webp',
  film: '/home/film.webp',
};
const FILM_SRC = '/home/film.mp4';
const isPicture = (picture: Picture) => picture in PICTURE_FILES;

const isOnStage = ({ opacity, y, scale }: SheetPose) =>
  opacity > VISIBLE_OPACITY && Math.abs(y) < OFF_STAGE && scale > VISIBLE_OPACITY;

const sheetsIn = (pose: StagePose) => [pose.main, ...pose.pages, ...pose.photos];
const showsFilm = (sheet: SheetPose) => isOnStage(sheet) && (sheet.front === 'film' || (sheet.wipe > 0 && sheet.nextFront === 'film'));

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

export interface PaperStageOptions {
  canvas: HTMLCanvasElement;
  context: WebGL2RenderingContext;
  /** The Vellum mark's shapes, which the pixels gather into. */
  markShapes: Path2D[];
  blue: string;
  fontFamily: string;
  narrow: boolean;
  still: boolean;
}

export type PaperStage = ReturnType<typeof createPaperStage>;

/** Draws the home page's sheets, pixels and mark for a given pose. It knows nothing of scrolling. */
export function createPaperStage({ canvas, context, markShapes, blue, fontFamily, narrow, still }: PaperStageOptions) {
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 80);
  camera.position.z = STAGE_HEIGHT / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);

  let disposed = false;
  const textures: Texture[] = [];
  const keep = <T extends Texture>(texture: T) => {
    textures.push(texture);
    return texture;
  };
  const fromCanvas = (source: HTMLCanvasElement) => {
    const texture = keep(new CanvasTexture(source));
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.minFilter = LinearMipmapLinearFilter;
    return texture;
  };

  const blank = fromCanvas(printBlank());
  const pictures = new Map<Picture, Texture>();
  const pictureOf = (picture: Picture) => pictures.get(picture) ?? blank;
  const [firstPrint, ...laterPrints] = PRINTS;
  const printOptions = { fontFamily, detail: narrow ? NARROW_DETAIL : 1 };
  pictures.set(firstPrint.picture, fromCanvas(firstPrint.print(printOptions)));

  const siteBlue = new Color(blue);
  // The sheet shaders write CSS colours as they are, so they need the blue before three's conversion.
  const rawBlue = siteBlue.clone().convertLinearToSRGB();

  const sheetPlane = new PlaneGeometry(1, 1, ...SHEET_SEGMENTS);
  const plane = new PlaneGeometry(1, 1);

  function addSheet() {
    const paper = new Mesh(sheetPlane, createSheetMaterial(blank));
    const shadow = new Mesh(plane, createShadowMaterial());
    paper.frustumCulled = false;
    shadow.renderOrder = -1;
    scene.add(shadow, paper);
    return { paper, shadow };
  }
  type Sheet = ReturnType<typeof addSheet>;

  const main = addSheet();
  const pages = Array.from({ length: 4 }, addSheet);
  const photos = Array.from({ length: 3 }, addSheet);

  const ground = new Mesh(plane, new MeshBasicMaterial({ color: siteBlue, transparent: true, side: DoubleSide }));
  const padlockPrint = fromCanvas(printPadlock());
  padlockPrint.colorSpace = SRGBColorSpace;
  const padlock = new Mesh(plane, new MeshBasicMaterial({ map: padlockPrint, transparent: true, depthTest: false }));
  padlock.renderOrder = 5;
  const mark = new Mesh(
    plane,
    new MeshBasicMaterial({ map: fromCanvas(printMark(markShapes, MARK_UNITS)), color: siteBlue, transparent: true, depthWrite: false }),
  );
  const pixels = createPaperPixels(markShapes, pictureOf('lease'), rawBlue);
  scene.add(ground, padlock, mark, pixels);

  const film = document.createElement('video');
  film.muted = true;
  film.loop = true;
  film.playsInline = true;
  film.preload = 'none';
  film.src = FILM_SRC;

  function placeSheet({ paper, shadow }: Sheet, pose: SheetPose, time: number) {
    paper.visible = isOnStage(pose);
    shadow.visible = paper.visible && pose.shadow > 0;
    paper.position.set(pose.x, pose.y, pose.z);
    paper.rotation.set(pose.turnX, pose.turnY, pose.turnZ);
    paper.scale.setScalar(pose.scale);
    if (!paper.visible) return;

    const { uniforms } = paper.material;
    uniforms.uSize.value.set(1, pose.aspect);
    uniforms.uFold.value.set(pose.foldTop, pose.foldBottom);
    uniforms.uRoll.value.set(pose.rollAt, pose.rollRadius, pose.rollAngle);
    uniforms.uRipple.value = still ? 0 : pose.ripple;
    uniforms.uTime.value = time;
    uniforms.uFront.value = pictureOf(pose.front);
    uniforms.uNextFront.value = pictureOf(pose.nextFront);
    uniforms.uBack.value = pictureOf('lease');
    uniforms.uIsPicture.value.set(Number(isPicture(pose.front)), Number(isPicture(pose.nextFront)));
    uniforms.uWipe.value = pose.wipe;
    uniforms.uOpacity.value = pose.opacity;
    uniforms.uPrintedBack.value = pose.printedBack;
    if (!shadow.visible) return;

    // The nearer the sheet, the further its shadow falls.
    const lift = 0.22 + Math.max(0, pose.z) * 0.25;
    const unfolded = 1 - 0.33 * (pose.foldTop + pose.foldBottom);
    const width = 1 + SHADOW_SPREAD;
    const height = pose.aspect * unfolded + SHADOW_SPREAD;
    shadow.position.set(pose.x + lift * 0.35, pose.y - lift * pose.scale * 0.16, pose.z - 0.35);
    shadow.rotation.copy(paper.rotation);
    shadow.scale.set(pose.scale * width, pose.scale * height, 1);
    shadow.material.uniforms.uSize.value.set(width, height);
    shadow.material.uniforms.uOpacity.value = 0.2 * pose.shadow * pose.opacity;
  }

  function placeGround(pose: SheetPose) {
    ground.visible = isOnStage(pose);
    ground.position.set(pose.x, pose.y, pose.z);
    ground.rotation.set(pose.turnX, pose.turnY, pose.turnZ);
    ground.scale.setScalar(pose.scale);
    ground.material.opacity = pose.opacity;
  }

  const onFoldedSheet = new Vector3();
  function placePadlock({ scale }: StagePose['seal'], sheetScale: number) {
    padlock.visible = scale > VISIBLE_OPACITY;
    if (!padlock.visible) return;
    padlock.position.copy(onFoldedSheet.set(0, 0, 0.07).applyMatrix4(main.paper.matrixWorld));
    padlock.rotation.copy(main.paper.rotation);
    padlock.scale.setScalar(scale * sheetScale * PADLOCK_SCALE);
  }

  function placePixels(pose: StagePose, time: number) {
    pixels.visible = pose.pixels.shown > 0;
    if (!pixels.visible) return;
    const { uniforms } = pixels.material;
    uniforms.uSheet.value.copy(main.paper.matrixWorld);
    uniforms.uSheetScale.value = pose.main.scale;
    uniforms.uMark.value.set(pose.mark.x, pose.mark.y, pose.mark.size / MARK_UNITS);
    uniforms.uScatter.value = pose.pixels.scatter;
    uniforms.uGather.value = pose.pixels.gather;
    uniforms.uTime.value = time;
    main.paper.visible = false;
    main.shadow.visible = false;
  }

  function placeMark({ x, y, size, opacity }: StagePose['mark']) {
    mark.visible = opacity > VISIBLE_OPACITY;
    mark.position.set(x, y, 0);
    mark.scale.setScalar(size);
    mark.material.opacity = opacity;
  }

  function runFilm(pose: StagePose) {
    const isShown = !still && sheetsIn(pose).some(showsFilm);
    if (isShown && film.paused) {
      film.play().catch((error: unknown) => {
        // Pausing interrupts play() (AbortError), and a browser that refuses to autoplay
        // (NotAllowedError) keeps the film's first frame.
        if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'NotAllowedError')) return;
        console.error('The home page film could not play:', error);
      });
    } else if (!isShown && !film.paused) {
      film.pause();
    }
  }

  function draw(pose: StagePose, time: number) {
    placeSheet(main, pose.main, time);
    // The padlock and the pixels take their places from the sheet, even once it is gone.
    main.paper.updateMatrixWorld();
    pages.forEach((page, i) => placeSheet(page, pose.pages[i], time));
    photos.forEach((photo, i) => placeSheet(photo, pose.photos[i], time));
    placeGround(pose.ground);
    placePadlock(pose.seal, pose.main.scale);
    placePixels(pose, time);
    placeMark(pose.mark);
    runFilm(pose);
    renderer.render(scene, camera);
  }

  /** Whether the pose keeps moving by itself, with no scrolling. */
  function isAlive(pose: StagePose) {
    if (still) return false;
    if (pose.pixels.shown > 0 && pose.pixels.gather < 1) return true;
    return sheetsIn(pose).some((sheet) => isOnStage(sheet) && (sheet.ripple > 0 || showsFilm(sheet)));
  }

  /** Prints and loads everything past the first sheet, a frame apart so scrolling stays smooth. */
  async function prepare() {
    for (const { picture, print } of laterPrints) {
      await nextFrame();
      if (disposed) return;
      const texture = fromCanvas(print(printOptions));
      renderer.initTexture(texture);
      pictures.set(picture, texture);
    }
    const loader = new TextureLoader();
    await Promise.all(
      Object.entries(PICTURE_FILES).map(async ([picture, file]) => {
        const texture = await loader.loadAsync(file);
        if (disposed) {
          texture.dispose();
          return;
        }
        renderer.initTexture(keep(texture));
        pictures.set(picture as Picture, texture);
      }),
    );
    if (disposed) return;
    if (!still) {
      film.addEventListener('playing', useFilm, { once: true });
      film.preload = 'auto';
    }
    await renderer.compileAsync(scene, camera);
  }

  function useFilm() {
    if (disposed) return;
    const moving = keep(new VideoTexture(film));
    moving.minFilter = LinearFilter;
    pictures.set('film', moving);
  }

  function resize(width: number, height: number) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function dispose() {
    disposed = true;
    film.removeEventListener('playing', useFilm);
    film.pause();
    film.removeAttribute('src');
    film.load();
    textures.forEach((texture) => texture.dispose());
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      object.material.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return { draw, isAlive, prepare, resize, dispose };
}
