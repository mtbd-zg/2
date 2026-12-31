// Tiny kept-in-the-browser achievement log: riding the train, soaking in a hot
// spring, spotting Santa's night flight and building a snowman. When any three
// have been earned a little "居民" badge pops up once. Nothing is sent anywhere;
// it all stays in localStorage for the next visit.

const STORAGE_KEY = 'christmas-island-achievements-v1';

export const ACHIEVEMENTS = {
  train: { icon: '🚂', label: '坐过环岛小火车' },
  spring: { icon: '♨', label: '泡过极光温泉' },
  santa: { icon: '🎅', label: '看过圣诞老人夜巡' },
  snowman: { icon: '⛄', label: '堆过一个雪人' },
};

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter(id => ACHIEVEMENTS[id]) : []);
  } catch (error) {
    return new Set();
  }
}

function save(earned) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...earned]));
  } catch (error) {
    // private mode / storage full: the badge still works for this visit
  }
}

const badgeShownKey = () => `${STORAGE_KEY}-badge`;

function showBadge(earned) {
  const container = document.createElement('div');
  container.className = 'achievement-badge';
  const title = document.createElement('div');
  title.className = 'achievement-badge-title';
  title.textContent = '圣诞岛居民';
  const subtitle = document.createElement('div');
  subtitle.className = 'achievement-badge-subtitle';
  const list = [...earned].map(id => {
    const a = ACHIEVEMENTS[id];
    return `<span class="achievement-badge-item">${a.icon}${a.label}</span>`;
  }).join('');
  subtitle.innerHTML = `集齐了三件冬日小事<br>${list}`;
  container.appendChild(title);
  container.appendChild(subtitle);
  document.body.appendChild(container);
  // reflow so the entry transition plays
  requestAnimationFrame(() => container.classList.add('is-visible'));
  setTimeout(() => {
    container.classList.remove('is-visible');
    setTimeout(() => container.remove(), 700);
  }, 4600);
}

export function createAchievements() {
  const earned = load();

  function unlock(id) {
    if (earned.has(id) || !ACHIEVEMENTS[id]) return;
    earned.add(id);
    save(earned);
    if (earned.size >= 3) {
      try {
        if (!localStorage.getItem(badgeShownKey())) {
          localStorage.setItem(badgeShownKey(), '1');
          showBadge(earned);
        }
      } catch (error) {
        showBadge(earned);
      }
    }
  }

  return {
    unlock,
    has: id => earned.has(id),
    get earned() { return earned; },
  };
}
