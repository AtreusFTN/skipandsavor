import { Lenis } from './lenis/lenis.js';
import { clamp01, primaryDelta, scrollAt } from './progress.js';
declare const gsap: typeof import('gsap').gsap;
declare const ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger;

export function bindJourney(section: HTMLElement, publish: (progress: number) => void) {
  gsap.registerPlugin(ScrollTrigger);
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let engine: Lenis;
  function configure() {
    engine?.destroy();
    engine = new Lenis({ autoRaf: false, smoothWheel: !media.matches, syncTouch: false,
      lerp: .085, wheelMultiplier: .86, gestureOrientation: 'both', anchors: false, respectReducedMotion: false });
    engine.on('scroll', ScrollTrigger.update);
  }
  configure();
  media.addEventListener('change', configure);
  gsap.ticker.add(seconds => engine.raf(seconds * 1000));
  const stage = section.querySelector<HTMLElement>('.viewport')!;
  const track = section.querySelector<HTMLElement>('.track')!;
  const chapters = Array.from(track.querySelectorAll<HTMLElement>('.chapter'));
  const atmospheres = chapters.map(chapter => {
    const layer = document.createElement('div');
    layer.className = 'scene-atmosphere';
    layer.setAttribute('aria-hidden', 'true');
    layer.append(document.createElement('i'), document.createElement('b'));
    chapter.append(layer);
    return layer;
  });
  // Keep the photograph and the live editorial copy on independent planes.
  const artSelectors = ['.stage > img, .stage > video', '.gallery-photo', '.savings-photo', '.coffee-set',
    '.dinner-photo', '.flavor-camera', '.price-gym', '.story-stage, .story-plinth', '.purchase-photo', '.endnote-art pre'];
  const galleryBackground = document.createElement('div');
  galleryBackground.className = 'gallery-photo';
  galleryBackground.setAttribute('aria-hidden', 'true');
  section.querySelector('.membership')?.prepend(galleryBackground);
  chapters.forEach((chapter, i) => {
    chapter.querySelectorAll(artSelectors[i]).forEach(art => art.classList.add('gallery-art'));
    const title = chapter.querySelector('h2');
    if (!title) return;
    // Wrap text nodes inside the existing italic and roman lines without replacing them.
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    let order = 0;
    nodes.forEach(node => {
      const fragment = document.createDocumentFragment();
      for (const token of node.data.split(/(\s+)/)) {
        if (!token.trim()) { fragment.append(token); continue; }
        const mask = document.createElement('span');
        const ink = document.createElement('span');
        mask.className = 'gallery-word';
        ink.className = 'gallery-ink';
        if (['dubai','training','strength','testimonials','$27.90'].includes(token.toLowerCase().replace(/[.!]$/, ''))) ink.classList.add('keyword-reflection');
        ink.style.setProperty('--word-delay', String(Math.min(order++, 6) * .065));
        ink.textContent = token;
        mask.append(ink);
        fragment.append(mask);
      }
      node.replaceWith(fragment);
    });
  });
  const price = section.querySelector<HTMLElement>('#price')!;
  const gymFrame = price.querySelector<HTMLImageElement>('.press-frame')!;
  const glass = section.querySelector<HTMLImageElement>('.travel-glass img')!;
  const spill = section.querySelector<HTMLImageElement>('.pour-sheet')!;
  const handoff = section.querySelector<HTMLElement>('.travel-glass')!;
  glass.src = section.querySelector<HTMLImageElement>('.current .shake-turn')!.src;
  let travel = 0;
  let distance = 0;
  const savingsChapter = section.querySelector<HTMLElement>('#savings')!;
  const kitchenCue = savingsChapter.querySelector<HTMLAudioElement>('audio')!;
  const soundToggle = savingsChapter.querySelector<HTMLButtonElement>('.savings-sound')!;
  let soundEnabled = false;
  let lifted = false;
  function playKitchenCue() {
    kitchenCue.currentTime = 0;
    void kitchenCue.play().catch(() => {});
  }
  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.textContent = soundEnabled ? 'Sound on' : 'Sound off';
    if (soundEnabled) playKitchenCue();
    else kitchenCue.pause();
  });
  let active = -1;
  function render(p: number) {
    const span = p * (chapters.length - 1);
    const first = clamp01(span);
    const second = clamp01(span - 2);
    const dinner = clamp01(span - 3);
    const ease = (v:number) => v*v*(3-2*v);
    const firstSlide = media.matches ? first : ease(clamp01((first-.60)/.40));
    const secondSlide = media.matches ? second : ease(clamp01((second-.64)/.34));
    const dinnerSlide = media.matches ? dinner : ease(clamp01((dinner-.16)/.52));
    const pairing = clamp01(span - 4);
    const pairingSlide = media.matches ? pairing : ease(clamp01((pairing-.06)/.62));
    const offer = clamp01(span - 5);
    const slide = media.matches ? offer : ease(clamp01(offer / .45));
    const stories = clamp01(span - 6);
    const arrival = media.matches ? stories : ease(clamp01(stories/.55));
    const purchase = clamp01(span - 7);
    const closing = clamp01(span - 8);
    const savings = clamp01(span - 1);
    savingsChapter.style.setProperty('--kitchen-open',String(media.matches ? 1 : ease(clamp01((savings-.19)/.36))));
    savingsChapter.style.setProperty('--bite-cut',String(media.matches ? 0 : ease(clamp01((second-.06)/.13))));
    savingsChapter.style.setProperty('--bite-contact',String(ease(clamp01((second-.29)/.065))));
    savingsChapter.style.setProperty('--bite-finish',String(ease(clamp01((second-.48)/.065))));
    savingsChapter.style.setProperty('--bite-push',String(media.matches ? 0 : ease(clamp01(second/.68))));
    const uncover = media.matches ? 1 : ease(clamp01((savings-.52)/.43));
    savingsChapter.style.setProperty('--uncover',String(uncover));
    if (span >= 1.56 && span < 2.4 && !lifted) {
      lifted = true;
      if (soundEnabled) playKitchenCue();
    }
    if (span < 1.4 || span > 2.6) {
      lifted = false;
      if (!kitchenCue.paused) kitchenCue.pause();
    }
    const offset = firstSlide + (media.matches ? savings : ease(savings)) + secondSlide + dinnerSlide + pairingSlide + slide + arrival + (media.matches ? purchase : ease(purchase)) + (media.matches ? closing : ease(closing));
    section.style.setProperty('--story-entry',String(media.matches ? 1 : ease(clamp01((stories-.18)/.65))));
    const lift = ease(clamp01((offer-.05)/.43));
    const reducedFlow = media.matches;
    const release = ease(clamp01((offer-.63)/.25));
    handoff.hidden = reducedFlow || offer <= 0 || offer >= .75;
    handoff.style.setProperty('--flight',String(lift));
    handoff.style.opacity = String(1-ease(clamp01((offer-.63)/.12)));
    section.style.setProperty('--handoff',String(reducedFlow || offer <= 0 ? 1 : 0));
    price.style.setProperty('--sit',String(reducedFlow ? 1 : ease(clamp01((offer-.86)/.13))));
    spill.hidden = reducedFlow || offer <= .395 || offer >= .89;
    let reveal = offer >= .89 || reducedFlow ? 1 : 0;
    if (!handoff.hidden || !spill.hidden) {
      // Cover crop, tilt and pivot match the travelling glass, even after it fades.
      const w = stage.clientWidth, h = stage.clientHeight;
      const portrait = matchMedia('(max-aspect-ratio:1/1)').matches;
      const boxH = portrait ? h*.58 : h;
      const aspect = price.dataset.flavor && price.dataset.flavor !== '0' ? 2 : 1672/941;
      const photoW = Math.max(w,boxH*aspect);
      const rimX = (w-photoW)*(portrait?.69:.58)+photoW*.466;
      const rimY = (boxH-photoW/aspect)*.5+photoW*.14;
      const angle = -58*lift*Math.PI/180, scale = 1-.39*lift;
      const dx = (rimX-w*.56)*scale, dy = (rimY-boxH*.48)*scale;
      const lipX = w*(.56+.14*lift)+dx*Math.cos(angle)-dy*Math.sin(angle);
      const lipY = h*(portrait?.04:0)+boxH*(.48+.05*lift)+dx*Math.sin(angle)+dy*Math.cos(angle);
      const growth = ease(clamp01((offer-.395)/.23));
      // Project the abdomen from the wide gym photograph through its cover crop.
      const gym = gymFrame.getBoundingClientRect();
      const viewport = stage.getBoundingClientRect();
      const aspectGym = gymFrame.naturalWidth / gymFrame.naturalHeight || 3.57;
      const drawnWidth = Math.max(gym.width, gym.height * aspectGym);
      const drawnHeight = drawnWidth / aspectGym;
      const targetX = gym.left - viewport.left + (gym.width - drawnWidth)*.70 + drawnWidth*.713;
      const targetY = gym.top - viewport.top + (gym.height - drawnHeight)*.5 + drawnHeight*.525;
      const reach = Math.min(w*.16, h*.19);
      const rise = reach*.95;
      const aim = ease(clamp01((offer-.16)/.235));
      const shiftX = (targetX + reach - lipX)*aim;
      const shiftY = (targetY - rise - lipY)*aim;
      glass.style.translate = shiftX+'px '+shiftY+'px';
      const remaining = 1-release;
      const tailX = lipX + shiftX - reach*release;
      const tailY = lipY + shiftY + rise*release;
      spill.style.width = Math.max(1,reach*growth*remaining)+'px';
      spill.style.height = Math.max(1,rise*growth*remaining)+'px';
      spill.style.left = tailX+'px';
      spill.style.top = tailY+'px';
      spill.style.opacity = String(Math.min(1,growth*10, (1-release)*12));
      reveal = ease(clamp01((offer-.63)/.26));
    }
    price.style.setProperty('--copy-mask',100*(1-reveal)+'%');
    // Hold both chapters in register while the oval at the glass rim opens.
    const iris = ease(clamp01((pairing - .06) / .63));
    const chapterWidth = travel / (chapters.length - 1);
    section.style.setProperty('--dinner-pin', pairingSlide * chapterWidth + 'px');
    section.style.setProperty('--strength-pin', (pairingSlide - 1) * chapterWidth + 'px');
    section.style.setProperty('--rim-x', (iris * 112) + '%');
    section.style.setProperty('--rim-y', (iris * (.25 + iris * .75) * 145) + '%');
    const settle = media.matches ? 1 : ease(clamp01((pairing-.22)/.62));
    section.style.setProperty('--pair-depth',String(1-settle));
    section.style.setProperty('--pair-type',String(media.matches ? 1 : ease(clamp01((pairing-.48)/.34))));
    section.style.setProperty('--cup-close', String(media.matches ? 1 : 1 + .85*ease(clamp01(dinner/.57))));
    section.style.setProperty('--plate-close', String(media.matches ? 1 : 1+.38*(1-ease(clamp01((dinner-.32)/.48)))));
    section.style.setProperty('--dinner-copy', String(media.matches ? 1 : ease(clamp01((dinner-.50)/.25))));
    track.style.transform = 'translate3d(' + (-travel * offset/(chapters.length-1)) + 'px,0,0)';
    atmospheres.forEach((layer, i) => {
      const crossing = offset - i;
      const visible = !media.matches && Math.abs(crossing) < 1.02;
      layer.hidden = !visible;
      const chapter = chapters[i];
      const phase = media.matches ? 0 : ease(clamp01(Math.abs(crossing) / .63));
      chapter.style.setProperty('--gallery-fold', String(phase));
      chapter.style.setProperty('--gallery-side', String(Math.sign(crossing)));
      if (visible) {
        layer.style.setProperty('--camera-slide', (crossing * 8).toFixed(2) + '%');
        layer.style.setProperty('--ambient-depth', (1 + Math.abs(crossing) * .07).toFixed(3));
      }
    });
    const index = Math.round(offset);
    if (index !== active) {
      active = index;
      chapters.forEach((chapter, i) => { chapter.inert = i !== active; });
    }
    publish(first);
    section.dispatchEvent(new CustomEvent('coffee-progress',{detail:second}));
  }
  const trigger = ScrollTrigger.create({
    trigger: section, start: 'top top', end: () => '+=' + Math.max(1,distance),
    scrub: true, invalidateOnRefresh: true, onUpdate: self => render(self.progress)
  });
  const measure = () => {
    travel = chapters[chapters.length - 1].offsetLeft - chapters[0].offsetLeft;
    distance = travel * (media.matches ? 1.35 : 2.8);
    section.style.height = stage.clientHeight + distance + 'px';
    engine.resize();
    ScrollTrigger.refresh();
    render(trigger.progress);
  };
  new ResizeObserver(measure).observe(stage);
  void document.fonts.ready.then(measure);
  media.addEventListener('change', measure);
  measure();
  function go(top: number) {
    engine.scrollTo(top, { immediate: media.matches, duration: 1.35, easing: t => 1 - (1 - t) ** 4 });
  }
  function navigate(hash: string) {
    const index = chapters.findIndex(chapter => '#' + chapter.id === hash);
    if (index < 0) return;
    go(scrollAt(index / (chapters.length - 1), trigger.start, distance));
  }
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.replaceState(null, '', link.hash);
      navigate(link.hash);
    });
  });
  const gallery = document.querySelector<HTMLElement>('#strength')!;
  const scenes = Array.from(gallery.querySelectorAll<HTMLElement>('.flavor-scene'));
  const buttons = Array.from(gallery.querySelectorAll<HTMLButtonElement>('[data-flavor]'));
  const descriptions = [
    'Strawberries and Greek yogurt, paired with grilled chicken and grains.',
    'Vanilla bean and chilled milk bring a mellow finish to the grilled chicken bowl.',
    'Dark cocoa and Greek yogurt make a rich, cool pairing for chargrilled chicken.'
  ];
  // Keep the splash in the same photographic coordinates as the cover image.
  scenes.forEach((scene, index) => {
    const arrival = scene.querySelector<HTMLElement>('.shake-arrival')!;
    const splash = document.createElement('div');
    splash.className = 'flavor-splash';
    arrival.append(splash);
    const arcs = [
      [-.08, -.09, 11], [-.052, -.15, 8], [-.03, -.075, 14],
      [.045, -.13, 10], [.083, -.10, 16], [.112, -.055, 7], [.066, -.065, 6]
    ];
    for (const [i, [dx, dy, size]] of arcs.entries()) {
      const drop = document.createElement('i');
      drop.style.setProperty('--x', dx * 100 + 'cqw');
      drop.style.setProperty('--y', dy * 100 + 'cqw');
      drop.style.setProperty('--size', size / 14 + 'cqw');
      drop.style.setProperty('--tilt', (dx > 0 ? 32 : -34) + 'deg');
      drop.style.setProperty('--delay', (560 + i * 34) + 'ms');
      splash.append(drop);
    }
    const anchor = () => {
      const w = scene.clientWidth, h = scene.clientHeight;
      const aspect = index === 0 ? 1672 / 941 : 2;
      const width = Math.max(w, h * aspect), height = width / aspect;
      const align = matchMedia('(max-aspect-ratio:1/1)').matches ? .69 : .58;
      splash.style.width = width + 'px';
      splash.style.left = ((w - width) * align + width * .558) + 'px';
      splash.style.top = ((h - height) / 2 + width * .135) + 'px';
    };
    new ResizeObserver(anchor).observe(scene);
    anchor();
  });
  let selected = 0;
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    if (selected === index) return;
    const previous = scenes[selected];
    const next = scenes[index];
    const direction = index > selected ? 1 : -1;
    selected = index;
    glass.src = next.querySelector<HTMLImageElement>('.shake-turn')!.src;
    price.dataset.flavor = spill.dataset.flavor = String(index);
    scenes.forEach(scene => {
      scene.getAnimations().forEach(animation => animation.cancel());
      scene.classList.toggle('current', scene === next);
      scene.style.zIndex = scene === next ? '2' : scene === previous ? '1' : '0';
    });
    buttons.forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
    gallery.querySelector('.flavor-note')!.textContent = descriptions[index];
    if (media.matches) return;
    const duration = 1200;
    previous.animate([{visibility:'visible',transform:'scale(1)'},{visibility:'visible',transform:'scale(1.09)'}],{duration});
    next.animate([
      {clipPath:'circle(0% at 58% 43%)',transform:'scale(1.19) translateX('+direction*2+'%)'},
      {clipPath:'circle(115% at 58% 43%)',transform:'scale(1.025)',offset:.72},
      {clipPath:'circle(150% at 58% 43%)',transform:'scale(1)'}
    ],{duration,easing:'cubic-bezier(.32,0,.18,1)'});
  }));
  const cards = Array.from(section.querySelectorAll<HTMLElement>('.story-card'));
  const count = section.querySelector<HTMLOutputElement>('.story-controls output')!;
  const dots = Array.from(section.querySelectorAll<HTMLButtonElement>('.story-dots button'));
  dots.forEach((dot, index) => dot.addEventListener('click', () => showStory(index)));
  let center = 0;
  function showStory(index:number) {
    center = (index + cards.length) % cards.length;
    cards.forEach((card,i) => {
      const position = (i-center+cards.length)%cards.length;
      card.dataset.position = ['center','right','left'][position];
      card.setAttribute('aria-hidden',String(i!==center));
    });
    dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === center)));
    count.textContent = (center+1)+' / '+cards.length;
  }
  showStory(0);
  section.querySelectorAll('.story-controls button').forEach((button,i) =>
    button.addEventListener('click',()=>showStory(center+(i?1:-1))));
  section.querySelector('.story-join')!.addEventListener('click',()=>navigate('#join'));
  const recipe = document.querySelector<HTMLDialogElement>('#recipe')!;
  document.querySelector('#open-recipe')!.addEventListener('click',()=>{recipe.showModal();engine.stop();});
  recipe.addEventListener('close',()=>engine.start());
  navigate(location.hash);
  addEventListener('keydown', event => {
    if (recipe.open || event.altKey || event.metaKey || event.ctrlKey || (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable=true],dialog'))) return;
    const end = engine.limit;
    const p = end ? engine.targetScroll / end : 0;
    const stops: Record<string, number> = { Home: 0, End: 1, ArrowLeft: p - 1/(chapters.length-1), ArrowRight: p + 1/(chapters.length-1) };
    if (!Object.hasOwn(stops, event.key)) return;
    event.preventDefault();
    go(scrollAt(clamp01(stops[event.key]), 0, end));
  });
  addEventListener('wheel', event => {
    if (!media.matches || event.ctrlKey || event.defaultPrevented || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    go(engine.targetScroll + primaryDelta(event.deltaX,event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1));
  }, { capture: true, passive: false });
  let x = 0, y = 0;
  addEventListener('touchstart', event => { if(event.touches.length === 1) { x = event.touches[0].clientX; y = event.touches[0].clientY; } }, { passive: true });
  addEventListener('touchmove', event => {
    if (event.touches.length !== 1) return;
    const touch = event.touches[0], dx = x - touch.clientX, dy = y - touch.clientY;
    x = touch.clientX; y = touch.clientY;
    if (Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    event.preventDefault();
    engine.scrollTo(scrollY + dx, { immediate: true });
  }, { passive: false });
}










