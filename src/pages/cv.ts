import '../styles/tokens.css';
import '../styles/cv.css';

// "Download PDF" uses the print stylesheet; the browser's dialog saves it as a PDF.
document.querySelector<HTMLButtonElement>('[data-print]')?.addEventListener('click', () => window.print());

// Hairline under the bar once the page scrolls.
const bar = document.querySelector('.cv-bar');
const onScroll = () => bar?.classList.toggle('is-scrolled', window.scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();
