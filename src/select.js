import { showOpening } from './houseView.js';
const looks = [
  {id:'blue', label:'蓝衫', hair:'#312c4d', coat:'#6599dd', bg:'#9dcce7',
    fringe:'M24 69Q19 14 70 14Q120 14 114 68L95 49L88 59L76 43Q63 61 24 69'},
  {id:'peach', label:'桃衫', hair:'#854442', coat:'#f59b86', bg:'#ffd595',
    fringe:'M27 69Q15 16 69 14Q124 16 114 70Q88 69 60 40Q55 56 27 69'}
];

function portrait({id,label,hair,coat,bg,fringe}) {
  const card = document.createElement('div');
  card.className = 'look';
  card.dataset.role = id;
  card.innerHTML = `<svg viewBox="0 0 140 140" aria-hidden="true">
    <circle cx="70" cy="70" r="63" fill="${bg}"/>
    <path fill="${hair}" d="M24 80Q9 16 68 14Q127 11 117 87L124 109Q74 130 17 108Z"/>
    <path fill="${coat}" d="M21 111Q70 69 119 111Q70 156 21 111"/>
    <path fill="#fff1d2" d="M44 99Q70 87 96 99Q83 128 70 107Q57 128 44 99"/>
    <rect x="32" y="31" width="76" height="70" rx="33" fill="#ffdfbe"/>
    <path fill="${hair}" d="${fringe}"/>
    <path stroke="#38233c" stroke-width="6" stroke-linecap="round" d="M54 69v5M86 69v5"/>
    <path stroke="#f29889" stroke-width="5" stroke-linecap="round" d="M44 81h7M89 81h7"/>
    <path fill="none" stroke="#833f49" stroke-width="2.4" d="M64 84q6 7 12 0"/>
    <path fill="#ffe58e" d="M102 29l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/>
  </svg>${label}`;
  return card;
}

export function mountSelection(view, run) {
  const inputs = new AbortController();
  const options = {signal:inputs.signal};
  const status = view.querySelector('p');
  const players = run.players;
  players.forEach((p,i) => Object.assign(p, {
    role:null, confirmed:false, room:i ? '电脑室' : '客厅', facing:'inward'
  }));
  const cards = looks.map(look => {
    const card = portrait(look);
    card.append(document.createElement('span'));
    card.addEventListener('click', () => choose(players[1], look), options);
    view.querySelector('.looks').append(card);
    return card;
  });

  function render() {
    for (const card of cards) {
      const owner = players.find(p => p.role === card.dataset.role);
      card.dataset.owner = owner?.id ?? '';
      card.querySelector('span').textContent = owner
        ? owner.id + (owner.confirmed ? ' · 已确认' : ' · 待确认') : '可选择';
    }
  }

  function choose(player, look) {
    if (player.confirmed) return;
    if (players.some(p => p !== player && p.role === look.id)) {
      status.textContent = '对方已选这款，请选择另一款。';
      return;
    }
    player.role = look.id;
    status.textContent = player.id + ' 已选择' + look.label + '，请确认。';
    render();
  }

  function confirmRole(player) {
    if (player.confirmed) return;
    if (!player.role) {
      status.textContent = player.id + ' 请先选择外观。';
      return;
    }
    player.confirmed = true;
    render();
    if (players.every(p => p.confirmed)) {
      inputs.abort();
      status.textContent = '正在打开出租屋…';
      async function enter() {
        try {
          await showOpening(run, looks, portrait);
          view.hidden = true;
        } catch (error) {
          console.error(error);
          const retry = document.createElement('button');
          retry.textContent = '重新加载出租屋';
          retry.onclick = () => { retry.disabled = true; enter(); };
          status.replaceChildren(retry);
        }
      }
      enter();
    } else {
      status.textContent = player.id + ' 已确认，等待另一位玩家。';
    }
  }

  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const key = event.code;
    if (['ArrowLeft','ArrowUp','KeyA','KeyW'].includes(key)) choose(players[0], looks[0]);
    else if (['ArrowRight','ArrowDown','KeyD','KeyS'].includes(key)) choose(players[0], looks[1]);
    else if (['KeyF','Space'].includes(key)) confirmRole(players[0]);
    else return;
    event.preventDefault();
  }, options);
  const main = view.closest('main');
  main.addEventListener('contextmenu', event => {
    event.preventDefault();
    if (event.button === 2) confirmRole(players[1]);
  }, options);
  render();
}
