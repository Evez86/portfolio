function initTextWave(targets) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function createWave({ element, radius, maxLift, maxTilt, follow, keepWord }) {
    const original = document.createElement('span');
    original.className = 'wave-original';
    original.append(...element.childNodes);

    const overlay = original.cloneNode(true);
    overlay.className = 'wave-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    element.append(original, overlay);

    const walker = document.createTreeWalker(overlay, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      textNodes.push(node);
    }

    const letters = [];
    for (const node of textNodes) {
      const fragment = document.createDocumentFragment();
      for (const part of node.data.split(/(\s+)/u).filter(Boolean)) {
        if (!part.trim()) {
          fragment.append(part);
          continue;
        }

        const word = document.createElement('span');
        if (keepWord?.(node.parentElement)) word.className = 'wave-word';
        for (const character of part) {
          const cell = document.createElement('span');
          cell.className = 'wave-letter';
          const glyph = document.createElement('span');
          glyph.className = 'wave-glyph';
          glyph.textContent = character;
          cell.append(glyph);
          word.append(cell);
          letters.push({ cell, glyph, offset: 0, angle: 0 });
        }
        fragment.append(word);
      }
      node.replaceWith(fragment);
    }
    return { element, original, letters, radius, maxLift, maxTilt, follow };
  }

  const waves = targets.map(createWave);
  const pointer = { source: null, x: 0, y: 0 };
  let frame = 0;
  let lastTime = null;

  function animate(time) {
    const elapsed = lastTime === null ? 16 : Math.min(time - lastTime, 40);
    lastTime = time;
    const easing = 1 - Math.exp(-elapsed / 65);
    const sourceBounds = pointer.source?.getBoundingClientRect();
    const cursorPosition = sourceBounds ? (pointer.x - sourceBounds.left) / sourceBounds.width : 0;
    let settling = false;

    for (const { element, original, letters, radius, maxLift, maxTilt, follow } of waves) {
      const bounds = original.getBoundingClientRect();
      const direct = pointer.source === original;
      const active = direct || (follow && pointer.source?.parentElement === follow);
      const targetX = direct ? pointer.x : bounds.left + bounds.width * cursorPosition;
      const targetY = direct ? pointer.y : bounds.top + bounds.height / 2;
      const strength = direct ? 1 : .65;
      const centers = active ? letters.map(({ cell }) => cell.getBoundingClientRect()) : [];
      let waving = false;

      letters.forEach((letter, index) => {
        let influence = 0;
        let distance = 0;
        if (active) {
          const center = centers[index];
          distance = Math.hypot(center.left + center.width / 2 - targetX, (center.top + center.height / 2 - targetY) * .75);
          influence = strength * Math.max(0, 1 - distance / radius) ** 2;
        }
        const phase = time / 170 - distance / radius * 3;
        const lift = maxLift * influence * (Math.sin(phase) * .55 - .52);
        const tilt = maxTilt * influence * Math.sin(phase);

        letter.offset += (lift - letter.offset) * easing;
        letter.angle += (tilt - letter.angle) * easing;
        const moving = Math.abs(letter.offset) > .04 || Math.abs(letter.angle) > .04;
        letter.glyph.style.transform = moving
          ? 'translateY(' + letter.offset.toFixed(2) + 'px) rotate(' + letter.angle.toFixed(2) + 'deg)'
          : '';
        waving ||= moving;
      });
      element.classList.toggle('wave-active', waving);
      settling ||= waving;
    }

    frame = pointer.source || settling ? requestAnimationFrame(animate) : 0;
    if (!frame) lastTime = null;
  }

  function trackPointer(event) {
    if (event.pointerType === 'touch' || reducedMotion.matches) return;
    pointer.source = event.currentTarget;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function releasePointer() {
    pointer.source = null;
  }

  for (const { original } of waves) {
    original.addEventListener('pointerenter', trackPointer);
    original.addEventListener('pointermove', trackPointer);
    original.addEventListener('pointerleave', releasePointer);
    original.addEventListener('pointercancel', releasePointer);
  }
  window.addEventListener('blur', releasePointer);
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    releasePointer();
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = null;
    for (const { element, letters } of waves) {
      element.classList.remove('wave-active');
      for (const letter of letters) {
        letter.offset = 0;
        letter.angle = 0;
        letter.glyph.style.transform = '';
      }
    }
  });
}
