const clips = document.querySelectorAll('#tara-case video');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const visibleFraction = 0.25;

if ('IntersectionObserver' in window) {
  const visibility = new IntersectionObserver(entries => {
    for (const { target: clip, intersectionRatio } of entries) {
      if (intersectionRatio >= visibleFraction && !reducedMotion.matches) {
        clip.play().catch(() => {});
      } else {
        clip.pause();
      }
    }
  }, { threshold: visibleFraction });

  for (const clip of clips) visibility.observe(clip);

  reducedMotion.addEventListener('change', () => {
    for (const clip of clips) {
      visibility.unobserve(clip);
      if (reducedMotion.matches) clip.pause();
      visibility.observe(clip);
    }
  });
}
