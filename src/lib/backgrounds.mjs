// 2026-11-28 交接终稿：只有这四张用于切换；翻转只作用于背景图层。
export const backgroundStorageKey = 'blog-background-v1';
export const backgrounds = [
  {
    id: '08-ink-lakeshore',
    name: '水墨远山',
    src: '/images/backgrounds/08-ink-lakeshore.webp',
    flip: false,
    shade: 0.1,
  },
  {
    id: '10-film-river',
    name: '沿河散步',
    src: '/images/backgrounds/10-film-river.webp',
    flip: false,
    shade: 0.1,
  },
  {
    id: '11-sandy-sunset',
    name: '沙滩落日',
    src: '/images/backgrounds/11-sandy-sunset.webp',
    flip: true,
    shade: 0.1,
  },
  {
    id: '14-seaside-terrace',
    name: '临海露台',
    src: '/images/backgrounds/14-seaside-terrace.webp',
    flip: true,
    shade: 0.1,
  },
];
export function resolveBackground(id) {
  return backgrounds.find((background) => background.id === id) || backgrounds[0];
}
