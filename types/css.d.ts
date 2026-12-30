// Lets TypeScript accept side-effect stylesheet imports such as `import './globals.css'`.
// Next.js/webpack handle the actual CSS at build time.
declare module '*.css';
