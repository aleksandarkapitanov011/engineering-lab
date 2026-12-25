/**
 * App shell: the home screen in two parts – the complex models and the basics (#/ and #/basics), the folders
 * (#/c/<id>) and the mechanism view with the bottom tab bar (#/m/<id>/<tab>).
 * It only uses the registry and the generic Mechanism interface.
 */
import { catalogue, categoriesIn, entriesIn, getCategory, getMechanism, sectionOf } from '../core/registry';
import type { CatalogEntry, CatalogSection, CategoryDef, Mechanism, Preview3D } from '../core/types';
import { CARD_PICTURE, mechanismPreview, thumbnail } from '../three/thumbs';
import { entitlements } from '../core/entitlements';
import { storage, type Theme } from '../core/storage';
import { lang, lt, saveLang, t, type StringKey } from '../i18n';
import { h, fromHTML } from '../ui/dom';
import { icons } from '../ui/icons';
import { showDialog } from '../ui/sheet';
import type { AppContext, TabId, TabSpec, TabView } from './context';
import { modelTab } from '../tabs/model';
import { assembleTab } from '../tabs/assemble';
import { drawingTab } from '../tabs/drawing';
import { gearLogo } from '../ui/logo';
import { createBackdrop } from '../ui/backdrop';
import { downloadButton } from './download';
import { packKept } from '../three/keep';
import { Viewer } from '../three/viewer';
import { createLoadingScreen } from './loading';
import { loadHandwriting, theoryTab } from '../tabs/theory';

const TABS: TabSpec[] = [modelTab, assembleTab, drawingTab, theoryTab];

export class Shell {
  private theme: Theme = storage.theme();
  private readonly themeListeners = new Set<(t: Theme) => void>();
  private current: { mechId: string; views: Map<TabId, TabView>; active: TabId | null; root: HTMLElement } | null =
    null;

  constructor(private readonly root: HTMLElement) {
    this.applyTheme();
    window.addEventListener('hashchange', () => this.route());
    this.route();
  }

  private ctx: AppContext = {
    theme: () => this.theme,
    onThemeChange: (fn) => {
      this.themeListeners.add(fn);
      return () => this.themeListeners.delete(fn);
    },
    goToTab: (id) => {
      if (this.current) location.hash = `#/m/${this.current.mechId}/${id}`;
    },
  };

  private applyTheme(): void {
    document.documentElement.dataset.theme = this.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', this.theme === 'dark' ? '#04070c' : '#edf1f7');
  }

  private toggleTheme(): void {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    storage.setTheme(this.theme);
    this.applyTheme();
    this.themeListeners.forEach((f) => f(this.theme));
  }

  private route(): void {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    if (parts[0] === 'm' && parts[1]) {
      const mech = getMechanism(parts[1]);
      if (!mech) {
        this.leaveMechanism();
        this.renderNotFound();
        return;
      }
      const tab = (TABS.find((x) => x.id === parts[2])?.id ?? 'model') as TabId;
      if (mech.preload && !this.loaded.has(mech.id)) {
        this.loadMechanism(mech, tab);
        return;
      }
      this.showMechanism(mech, tab);
    } else if (parts[0] === 'c' && parts[1] && getCategory(parts[1])) {
      this.leaveMechanism();
      this.renderCategory(getCategory(parts[1])!);
    } else {
      this.leaveMechanism();
      this.renderHome(parts[0] === 'basics' ? 'basics' : 'complex');
    }
  }

  /** The home screen of a part: #/ for the complex models, #/basics for the basics. */
  private sectionHref(section: CatalogSection): string {
    return section === 'basics' ? '#/basics' : '#/';
  }

  // ---------- Home / catalogue ----------

  private themeButton(): HTMLElement {
    const btn = h('button', {
      class: 'icon-btn',
      'aria-label': this.theme === 'dark' ? t('themeLight') : t('themeDark'),
      html: this.theme === 'dark' ? icons.sun : icons.moon,
      onclick: () => {
        this.toggleTheme();
        btn.innerHTML = this.theme === 'dark' ? icons.sun : icons.moon;
        btn.setAttribute('aria-label', this.theme === 'dark' ? t('themeLight') : t('themeDark'));
      },
    });
    return btn;
  }

  /** BG / EN switch: saves the choice and reloads on the same screen, so every text is rebuilt. */
  private langButton(): HTMLElement {
    const other = lang() === 'bg' ? 'en' : 'bg';
    return h(
      'button',
      {
        class: 'icon-btn lang-btn',
        'aria-label': t('switchLang'),
        title: t('switchLang'),
        onclick: () => {
          saveLang(other);
          location.reload();
        },
      },
      other.toUpperCase(),
    );
  }

  /** Models that can be opened in the folders of one part of the home screen. */
  private sectionModels(section: CatalogSection): Mechanism[] {
    const ids = new Set(categoriesIn(section).map((c) => c.id));
    return catalogue().filter((e): e is Mechanism => e.kind === 'mechanism' && ids.has(e.category));
  }

  private renderHome(section: CatalogSection): void {
    const cats = categoriesIn(section).map((cat) => ({ cat, ready: this.readyCount(cat) }));
    const open = cats.filter((c) => c.ready > 0);
    const inDev = cats.filter((c) => c.ready === 0);
    const models = this.sectionModels(section);
    const featured = section === 'complex' ? [...models].reverse().find((e) => !!e.featured) : undefined;
    const page = h(
      'div',
      { class: `home home-${section}` },
      this.art('home'),
      this.topBar(),
      this.sectionSwitch(section),
      section === 'complex' ? (featured ? this.hero(featured) : null) : this.basicsHero(models),
      this.sectionHead(t(section === 'complex' ? 'complexFolders' : 'basicsFolders'), this.models(models.length), 'catalogue'),
      h('div', { class: 'grid-lines folders' }, ...open.map(({ cat, ready }) => this.folderCard(cat, ready))),
      inDev.length ? this.sectionHead(t('inDevTitle'), String(inDev.length)) : null,
      inDev.length ? h('div', { class: 'dev-list' }, ...inDev.map(({ cat }) => this.devFolder(cat))) : null,
      h('footer', { class: 'app-version' }, h('span', null, t('appName')), h('button', { class: 'licences', onclick: () => this.showLicences() }, t('licences')), h('span', null, __APP_VERSION__)),
    );
    this.root.replaceChildren(page);
  }

  /** Whose work the app uses: a CC BY licence asks for the author's name in the app itself. */
  private showLicences(): void {
    const link = (text: string, href: string): HTMLElement => h('a', { href, target: '_blank', rel: 'noopener' }, text);
    const rows = catalogue()
      .filter((e): e is Mechanism => e.kind === 'mechanism' && !!e.credit)
      .map((m) => h('p', null, `${lt(m.title)}: `, link(lt(m.credit!.text), m.credit!.href)));
    showDialog(t('licences'), h('div', null, ...rows, h('p', null, link(t('licencesAll'), `${import.meta.env.BASE_URL}models/CREDITS.txt`))), [{ label: t('ok'), primary: true }]);
  }

  /** The two parts of the home screen, side by side: the complex models and the basics. */
  private sectionSwitch(active: CatalogSection): HTMLElement {
    const tab = (id: CatalogSection, n: string, title: StringKey, sub: StringKey): HTMLElement => {
      const count = this.sectionModels(id).length;
      return h(
        'a',
        { class: 'sec-tab', href: this.sectionHref(id), role: 'tab', 'aria-selected': String(id === active) },
        h('span', { class: 'sec-tab-num', 'aria-hidden': 'true' }, n),
        h('span', { class: 'sec-tab-text' }, h('strong', null, t(title)), h('span', null, `${t(sub)} · ${this.models(count)}`)),
      );
    };
    return h(
      'nav',
      { class: 'sec-switch', role: 'tablist', 'aria-label': t('sections') },
      tab('complex', '01', 'sectionComplex', 'sectionComplexSub'),
      tab('basics', '02', 'sectionBasics', 'sectionBasicsSub'),
    );
  }

  /** The head of the basics: what the library is, and how much there is to learn in it. */
  private basicsHero(models: Mechanism[]): HTMLElement {
    const sum = (f: (m: Mechanism) => number): number => models.reduce((a, m) => a + f(m), 0);
    const stats = [
      [models.length, models.length === 1 ? t('modelOne') : t('modelMany')],
      [sum((m) => m.drawings.length), t('drawingMany')],
      [sum((m) => m.quiz.length), t('questionMany')],
    ].filter(([n]) => (n as number) > 0) as [number, string][];
    return h(
      'section',
      { class: 'folder-hero basics-hero' },
      h('p', { class: 'eyebrow' }, h('span', { class: 'eyebrow-new' }, '02'), h('span', null, t('sectionBasics'))),
      this.headline(t('basicsTitle')),
      h('p', { class: 'hero-sub' }, t('basicsLead')),
      stats.length ? h('div', { class: 'stats' }, ...stats.map(([n, l]) => this.stat(n, l))) : null,
    );
  }

  /** Background of the menu: space light, stars and a technical drawing that changes every minute. */
  private art(name: string): HTMLElement {
    return createBackdrop(name);
  }

  /** Thin top bar: the mark and the name on the left (or a back button to `back`), language and theme on the right. */
  private topBar(back?: string): HTMLElement {
    return h(
      'header',
      { class: 'top-bar' },
      back
        ? h('a', { class: 'icon-btn', href: back, 'aria-label': t('back'), html: icons.back })
        : h(
            'a',
            { class: 'brand', href: '#/', 'aria-label': t('appName') },
            h('span', { class: 'brand-mark', 'aria-hidden': 'true', html: gearLogo }),
            h('span', { class: 'brand-name' }, t('appName')),
          ),
      h('div', { class: 'head-btns' }, this.langButton(), this.themeButton()),
    );
  }

  /** Small spaced-capitals label with a hairline running to the right, and a count at its end. */
  private sectionHead(label: string, count?: string, id?: string): HTMLElement {
    return h(
      'div',
      { class: 'sec-head', id },
      h('h2', { class: 'section-label' }, label),
      h('span', { class: 'sec-rule', 'aria-hidden': 'true' }),
      count ? h('span', { class: 'sec-count' }, count) : null,
    );
  }

  private readyCount(cat: CategoryDef): number {
    return entriesIn(cat.id).filter((e) => e.kind === 'mechanism').length;
  }

  /** "1 модел", "3 модела". */
  private models(n: number): string {
    return `${n} ${n === 1 ? t('modelOne') : t('modelMany')}`;
  }

  /** Big capitals headline; its size also follows the longest word, so no word is ever split. */
  private headline(text: string): HTMLElement {
    const longest = Math.max(...text.split(/s+/).map((w) => w.length));
    return h('h1', { class: 'hero-title', style: `--chars: ${longest}` }, text);
  }

  /** A big number with a small spaced-capitals label under it. */
  private stat(value: string | number, label: string): HTMLElement {
    return h('div', { class: 'stat' }, h('strong', null, String(value)), h('span', null, label));
  }

  /** The featured model: big headline, its numbers and the picture on the black stage. */
  private hero(mech: Mechanism): HTMLElement {
    this.warmUp(mech);
    const cat = getCategory(mech.category);
    const plural = (n: number, one: StringKey, many: StringKey): string => (n === 1 ? t(one) : t(many));
    const stats = [
      [mech.parts.length, plural(mech.parts.length, 'partOne', 'partMany')],
      [mech.drawings.length, plural(mech.drawings.length, 'drawingOne', 'drawingMany')],
      [mech.quiz.length, plural(mech.quiz.length, 'questionOne', 'questionMany')],
    ].filter(([n]) => (n as number) > 0) as [number, string][];
    const openBtn = h('button', { class: 'btn primary sq' }, t('openModel'), h('span', { html: icons.chevronRight }));
    openBtn.addEventListener('click', () => void this.openEntry(mech));
    const allBtn = h('a', { class: 'btn ghost sq', href: '#catalogue' }, t('browseCatalogue'));
    allBtn.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' });
    });
    const pic = this.thumb(`mechanism:${mech.id}`, mech.thumbnail, mechanismPreview(mech));
    pic.classList.add('hero-pic');
    pic.addEventListener('click', () => void this.openEntry(mech));
    return h(
      'section',
      { class: 'hero' },
      h(
        'div',
        { class: 'hero-text' },
        h(
          'p',
          { class: 'eyebrow' },
          h('span', { class: 'eyebrow-new' }, t('featuredNew')),
          cat ? h('span', null, lt(cat.title)) : null,
        ),
        this.headline(lt(mech.title)),
        h('p', { class: 'hero-sub' }, lt(mech.subtitle)),
        stats.length ? h('div', { class: 'stats' }, ...stats.map(([n, l]) => this.stat(n, l))) : null,
        h('div', { class: 'hero-btns' }, openBtn, downloadButton(mech), allBtn),
      ),
      pic,
    );
  }

  /** A catalogue folder on the home screen: picture, name, how many models are in it. */
  private folderCard(cat: CategoryDef, ready: number): HTMLElement {
    const soon = entriesIn(cat.id).length - ready;
    return h(
      'a',
      { class: 'cell folder', href: `#/c/${cat.id}`, 'aria-label': lt(cat.title) },
      this.thumb(`cat:${cat.id}`, cat.thumbnail, cat.preview),
      h(
        'div',
        { class: 'cell-text' },
        h('h3', null, lt(cat.title)),
        h('p', null, lt(cat.subtitle)),
        h(
          'div',
          { class: 'cell-foot' },
          this.stat(ready, ready === 1 ? t('modelOne') : t('modelMany')),
          soon > 0 ? h('span', { class: 'cell-soon' }, `+${soon} ${t('inDev')}`) : null,
          h('span', { class: 'cell-arrow', html: icons.chevronRight }),
        ),
      ),
    );
  }

  /** A folder that has no models yet: a row under "In development". */
  private devFolder(cat: CategoryDef): HTMLElement {
    return h(
      'a',
      { class: 'dev-row', href: `#/c/${cat.id}`, 'aria-label': lt(cat.title) },
      this.thumb(`cat:${cat.id}`, cat.thumbnail, cat.preview),
      h(
        'div',
        { class: 'dev-text' },
        h('h3', null, lt(cat.title)),
        h('p', null, `${this.models(entriesIn(cat.id).length)} ${t('inDev')}`),
      ),
      h('span', { class: 'dev-cta', html: icons.chevronRight }),
    );
  }

  /** The entries of one folder: the ready models first, then the ones in development. */
  private renderCategory(cat: CategoryDef): void {
    const items = entriesIn(cat.id);
    const ready = items.filter((e) => e.kind === 'mechanism');
    const soon = items.filter((e) => e.kind !== 'mechanism');
    this.root.replaceChildren(
      h(
        'div',
        { class: 'home' },
        this.art(`folder:${cat.id}`),
        this.topBar(this.sectionHref(sectionOf(cat.id))),
        h(
          'section',
          { class: 'folder-hero' },
          this.headline(lt(cat.title)),
          h('p', { class: 'hero-sub' }, lt(cat.subtitle)),
          // The numbers only where there are models (a folder in development lists its count below).
          ready.length
            ? h(
                'div',
                { class: 'stats' },
                this.stat(ready.length, ready.length === 1 ? t('modelOne') : t('modelMany')),
                soon.length ? this.stat(soon.length, t('inDev')) : null,
              )
            : null,
        ),
        ready.length ? this.sectionHead(t('available'), String(ready.length)) : null,
        ready.length ? h('div', { class: 'grid-lines' }, ...ready.map((e) => this.card(e))) : null,
        soon.length ? this.sectionHead(ready.length ? t('lockedTitle') : t('inDevTitle'), String(soon.length)) : null,
        soon.length && !ready.length ? h('p', { class: 'empty-note' }, t('inDevEmpty')) : null,
        soon.length ? h('div', { class: 'grid-lines soon-grid' }, ...soon.map((e) => this.soonCard(e))) : null,
      ),
    );
  }

  /** Card picture: the line drawing at first, replaced by the rendered 3D image when it is ready. */
  private thumb(id: string, svg: string, preview?: Preview3D): HTMLElement {
    const el = h('div', { class: 'card-thumb' });
    el.appendChild(fromHTML(svg));
    if (preview) {
      const instant = thumbnail(
        id,
        preview,
        (url) => {
          const img = h('img', { class: 'card-img', src: url, alt: '', draggable: 'false' });
          el.replaceChildren(img);
          el.classList.add('has-img');
        },
        CARD_PICTURE,
      );
      if (instant) el.classList.add('no-fade');
    }
    return el;
  }

  private entryThumb(entry: CatalogEntry): HTMLElement {
    return this.thumb(`${entry.kind}:${entry.id}`, entry.thumbnail, entry.kind === 'mechanism' ? mechanismPreview(entry) : entry.preview);
  }

  /** A model that can be opened. */
  /** A model that can be opened. */
  private card(entry: CatalogEntry): HTMLElement {
    if (entry.kind === 'mechanism') this.warmUp(entry);
    const card = h(
      'button',
      { class: 'cell', 'aria-label': lt(entry.title) },
      this.entryThumb(entry),
      h(
        'div',
        { class: 'cell-text' },
        h('h3', null, lt(entry.title)),
        h('p', null, lt(entry.subtitle)),
        h('div', { class: 'cell-foot' }, h('span', { class: 'cell-open' }, t('openModel')), h('span', { class: 'cell-arrow', html: icons.chevronRight })),
      ),
    );
    card.addEventListener('click', () => void this.openEntry(entry));
    return card;
  }

  /** A model in development: smaller and quieter. */
  private soonCard(entry: CatalogEntry): HTMLElement {
    const card = h(
      'button',
      { class: 'cell soon', 'aria-label': `${lt(entry.title)} – ${t('soon')}` },
      this.entryThumb(entry),
      h('div', { class: 'cell-text' }, h('h3', null, lt(entry.title)), h('p', null, lt(entry.subtitle))),
    );
    card.addEventListener('click', () => this.showLocked());
    return card;
  }

  private async openEntry(entry: CatalogEntry): Promise<void> {
    if (entry.kind !== 'mechanism' || (entry.pro && !(await entitlements().isPro()))) {
      this.showLocked();
      return;
    }
    location.hash = `#/m/${entry.id}/model`;
  }

  private showLocked(): void {
    showDialog(t('lockedTitle'), h('p', null, t('lockedBody')), [{ label: t('ok'), primary: true }]);
  }

  /**
   * A big model that is on the device already is read while the home screen stands idle: a tap then opens it at once.
   * One that is not is left alone (it may be somebody's mobile data).
   */
  private warmUp(mech: Mechanism): void {
    if (!import.meta.env.PROD || !mech.preload || this.loaded.has(mech.id)) return;
    window.setTimeout(() => {
      void packKept(mech)
        .then((kept) => {
          if (!kept) return;
          if (!this.current) void Viewer.prepare(this.theme);
          return mech.preload!().then(() => void this.loaded.add(mech.id));
        })
        .catch(() => undefined); // (opening it will say what is wrong)
    }, 700);
  }

  /** Mechanisms whose assets are loaded (see Mechanism.preload). */
  private readonly loaded = new Set<string>();

  private loadMechanism(mech: Mechanism, tab: TabId): void {
    this.leaveMechanism();
    const screen = createLoadingScreen(mech);
    this.root.replaceChildren(screen.el);
    const hash = location.hash;
    // The view is made while the model comes.
    if (tab === 'model' || tab === 'assemble') void Viewer.prepare(this.theme);
    mech.preload!((loaded, total) => screen.progress(loaded, total)).then(
      () => {
        this.loaded.add(mech.id);
        screen.finish(() => {
          // Still on this mechanism (the user may have gone back meanwhile).
          if (location.hash === hash) this.route();
          else Viewer.drop();
        });
      },
      (e) => {
        console.warn('model failed to load', mech.id, e);
        Viewer.drop();
        screen.fail(t('loadFailed'), h('a', { class: 'btn', href: '#/c/' + mech.category }, t('back')));
      },
    );
  }

  private renderNotFound(): void {
    this.root.replaceChildren(
      h(
        'div',
        { class: 'home' },
        h('p', null, t('notFound')),
        h('a', { class: 'btn', href: '#/' }, t('back')),
      ),
    );
  }

  // ---------- Mechanism view ----------

  private showMechanism(mech: Mechanism, tab: TabId): void {
    if (!this.current || this.current.mechId !== mech.id) {
      this.leaveMechanism();
      const content = h('main', { class: 'tab-content' });
      const tabbar = h('nav', { class: 'tabbar', role: 'tablist' });
      for (const [i, spec] of TABS.entries()) {
        tabbar.appendChild(
          h(
            'a',
            {
              class: 'tab',
              role: 'tab',
              href: `#/m/${mech.id}/${spec.id}`,
              'data-tab': spec.id,
              'aria-selected': 'false',
            },
            h('span', { class: 'tab-num', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')),
            fromHTML(icons[spec.icon]),
            h('span', { class: 'tab-label' }, t(spec.label)),
          ),
        );
      }
      // The orange line above the active tab, sliding from tab to tab.
      tabbar.append(h('span', { class: 'tab-ink', 'aria-hidden': 'true' }));
      tabbar.style.setProperty('--tabs', String(TABS.length));
      const cat = getCategory(mech.category);
      const header = h(
        'header',
        { class: 'mech-head' },
        h('a', { class: 'icon-btn', href: `#/c/${mech.category}`, 'aria-label': t('back'), html: icons.back }),
        h(
          'div',
          { class: 'mech-title' },
          // A small breadcrumb above the title: folder / number and name of the open tab.
          h(
            'div',
            { class: 'mech-crumb', 'aria-hidden': 'true' },
            h('span', { class: 'crumb-cat' }, cat ? lt(cat.title) : ''),
            h('span', { class: 'crumb-sep' }, '/'),
            h('span', { class: 'crumb-tab' }),
          ),
          h('h1', null, lt(mech.title)),
          h('p', null, lt(mech.subtitle)),
        ),
        h('div', { class: 'head-btns' }, this.langButton(), this.themeButton()),
      );
      const root = h('div', { class: 'mech' }, header, content, tabbar);
      this.root.replaceChildren(root);
      this.current = { mechId: mech.id, views: new Map(), active: null, root };
      window.setTimeout(loadHandwriting, tab === 'theory' ? 0 : 1000);
    }
    const cur = this.current!;
    if (cur.active === tab) return;
    if (cur.active) {
      const prev = cur.views.get(cur.active)!;
      prev.deactivate();
      prev.el.hidden = true;
    }
    let view = cur.views.get(tab);
    if (!view) {
      view = TABS.find((x) => x.id === tab)!.create(mech, this.ctx);
      view.el.classList.add('tab-panel');
      cur.root.querySelector('.tab-content')!.appendChild(view.el);
      cur.views.set(tab, view);
    }
    view.el.hidden = false;
    cur.active = tab;
    cur.root.querySelectorAll<HTMLElement>('.tab').forEach((a, i) => {
      const on = a.dataset.tab === tab;
      a.classList.toggle('active', on);
      a.setAttribute('aria-selected', String(on));
      if (on) cur.root.querySelector<HTMLElement>('.tabbar')?.style.setProperty('--i', String(i));
    });
    const tabIndex = TABS.findIndex((x) => x.id === tab);
    const crumb = cur.root.querySelector<HTMLElement>('.crumb-tab');
    if (crumb) crumb.textContent = `${String(tabIndex + 1).padStart(2, '0')} ${t(TABS[tabIndex].label)}`;
    view.activate();
  }

  private leaveMechanism(): void {
    if (!this.current) return;
    for (const v of this.current.views.values()) {
      v.deactivate();
      v.dispose();
    }
    this.current = null;
  }
}
