# Winnow

Desktop app to screen and triage scientific articles. Import a reference library, mark studies with the keyboard, filter, read titles and abstracts in your language, and export the included studies.

![Winnow triage view](docs/screenshots/01-triage-view.png)

## Download

Go to the [latest release](https://github.com/Gustavo-Henrique-glitch/winnow-systematic-review/releases/latest) and download the file for your system:

- **Windows**: `Winnow-<version>-windows-portable.exe`. Double-click to run; no installation is needed.
- **Linux**: `Winnow-<version>-linux-x86_64.AppImage`. Make it executable and run it:

  ```bash
  chmod +x Winnow-1.0.0-linux-x86_64.AppImage
  ./Winnow-1.0.0-linux-x86_64.AppImage
  ```

## What it does

- **Import** references in five common formats: RIS (`.ris`), BibTeX (`.bib`), EndNote (`.enw`), PubMed/MEDLINE (`.nbib`) and CSV (`.csv`). File layout is detected from the extension or the content.
- **Export** marked articles in the same five formats (RIS, BibTeX, EndNote, PubMed/MEDLINE, CSV).
- **Keyboard triage**: `I` include, `E` exclude, `T` maybe, arrow keys to navigate, `Ctrl+Z` to undo up to 50 steps (including bulk actions).
- **Bulk actions** on all visible articles, respecting the active filters.
- **Boolean search** (`AND`, `OR`, `NOT`, parentheses and exact phrases), without `eval`.
- **Filters**: year, exclude terms, required terms, study type, participant count, mark status, article language and sorting.
- **First-run setup** in one of 50 languages. Winnow detects the operating system language and asks you to confirm it. The same language is used for the interface and for article translations. You can change it later in Settings.
- **Article translation**: Winnow detects the language of each title and abstract and translates it into your app language. Offline translation (Mozilla Bergamot) works between English and French, German, Spanish, Italian, Portuguese, Russian, Czech, Estonian, Bulgarian and Ukrainian. Other language pairs are translated online with Google Translate and need an internet connection.
- **Loss protection**: Winnow warns before replacing unexported marks or closing the app with pending work.

## How to use

1. **Import**: click **Import** and choose a reference file.
2. **Filter**: use the boolean search, the year range, exclude terms or **Advanced filters**.
3. **Triage**: select an article and press `I`, `E` or `T`. Use **Translated** or **Side by side** to read the abstract in your language.
4. **Export**: click **Export**, choose format and scope, and save the file.

### Keyboard shortcuts

| Key | Action |
| :--- | :--- |
| `I` | Include (moves to the next article) |
| `E` | Exclude (moves to the next article) |
| `T` | Maybe (moves to the next article) |
| `←` / `↑` | Previous article |
| `→` / `↓` | Next article |
| `Ctrl+Z` | Undo the last mark |

Shortcuts are disabled while the focus is in a text field.

## Settings and updates

Open the gear button in the top bar to change the language, read how translation works, show the tutorial again, check for updates, or uninstall Winnow.

Winnow checks GitHub Releases for a newer version at startup and shows a banner inside the app when one is available. Installed builds (Windows setup, `.deb`, `.rpm` and AppImage) can download and install the update without opening the browser. The portable Windows executable opens the release download page instead.

## Stack

- Electron 33 + React 18 + TypeScript (strict)
- Vite 6 + Tailwind CSS 4
- Zustand (global state)
- `@tanstack/react-virtual` (virtualized list)
- `papaparse` (CSV), `franc-min` (language detection), `uuid`
- `@mkljczk/bergamot-translator` (offline translation via WebAssembly)
- Vitest (tests)

## How it works

The renderer (React) has no direct file-system access. File reading/writing, external links, online translation requests and the translation-model cache go through IPC to the Electron main process. Parsers, exporters and filters are pure functions under `src/parsers/` and `src/utils/`. The triage state lives in one Zustand store (`src/store/useArticleStore.ts`). Interface texts live in `src/i18n/locales/*.json`; English is the source catalog and the other 49 files are generated with `npm run translate-locales`.

## Development

Requirements: Node.js 20+ and npm. See [`requirements.txt`](requirements.txt) for the full list.

```bash
npm install
npm run dev            # open the app in development mode
npm test               # run the tests
npx tsc -b --noEmit    # typecheck
npm run build:renderer # build the web bundle
```

Packaged builds:

```bash
npm un build r      # Windows portable (.exe)
npm run build:linux # Linux AppImage
```

Build artifacts go to `release/`.

### Publish a new release

The workflow `.github/workflows/release.yml` builds the Windows and Linux binaries and attaches them to a GitHub Release when a version tag is pushed:

```bash
git tag v1.0.0
git push origin v1.0.0
```

## License

[MIT](LICENSE)
