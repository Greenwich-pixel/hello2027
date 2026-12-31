export async function loadStory() {
  const response = await fetch(new URL('./story.json', import.meta.url), {cache:'no-cache'});
  if (!response.ok) throw new Error('剧情加载失败 ' + response.status);
  return response.json();
}

// Both scenes supply their own background, player slots and completion handler.
export function playDialogue(view, story, chapter, onEnd) {
  const script = story[chapter];
  const seats = [...view.querySelectorAll('li[data-player]')];
  const box = view.querySelector('footer');
  const input = new AbortController();
  const options = {signal:input.signal, capture:true};
  let held = false;
  let current;

  function show(id) {
    current = script.lines[id];
    const player = seats.find(s => s.dataset.player === current.speaker);
    box.querySelector('.speaker').textContent = story.names[player.dataset.role];
    box.querySelector('.speech').textContent = current.text;
    box.dataset.line = id;
    view.dataset.phase = script.background;
    for (const seat of seats) {
      seat.toggleAttribute('data-speaking', seat === player);
      seat.dataset.expression = seat.dataset.player === current.portrait ? current.expression : 'normal';
    }
  }

  function advance() {
    if (input.signal.aborted) return;
    if (current.next !== null) return show(current.next);
    input.abort();
    for (const seat of seats) seat.removeAttribute('data-speaking');
    delete box.dataset.line;
    onEnd(script.end);
  }

  function consume(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  show(script.first);
  window.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey) return;
    consume(event);
    if (!event.repeat) held = true;
  }, options);
  window.addEventListener('keyup', event => {
    if (event.code !== 'Space' || !held) return;
    consume(event);
    held = false;
    advance();
  }, options);
  window.addEventListener('blur', () => { held = false; }, options);
  view.addEventListener('click', event => {
    if (event.button !== 0) return;
    consume(event);
    if (!held) advance();
  }, options);
  view.addEventListener('contextmenu', consume, options);
  return () => input.abort();
}
