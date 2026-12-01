# SVG Tools

A browser-based toolkit for working with SVGs: paste or open an SVG, preview it, clean it up, export it, and keep it in collections. Built with Next.js and Tailwind CSS. Everything runs in your browser; nothing is uploaded.

## Features

- **Paste, open or drop** an `.svg` file into the editor, with validation as you type
- **Preview** on a transparent (checkerboard), light or dark background
- **Download** as SVG, PNG, JPG or WebP, with 1x–4x scaling for image formats
- **Optimise** with [SVGO](https://github.com/svg/svgo), showing the size saved (and undo)
- **Copy** the SVG code, or copy it as a PNG image, to the clipboard
- **Collections**: organise saved SVGs into collections and folders, drag to reorder, and rename anything
- **Edit saved SVGs**: load one into the editor, change it, then update the saved copy
- Light and dark mode

Saved collections live in your browser's local storage, so they're specific to that browser and limited to a few MB.

SVGs are always shown as images, so any scripts inside a pasted SVG can't run in the app.

## Getting started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run the development server:
   ```bash
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000)

## Scripts

- `npm run dev`: start the dev server
- `npm run build`: production build
- `npm run lint`: run ESLint

## Built with

- [Next.js](https://nextjs.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [SVGO](https://github.com/svg/svgo)
