import fs from 'node:fs/promises';
import path from 'node:path';
const [command, ...args] = process.argv.slice(2);
const option = (name) =>
  args
    .find((a) => a.startsWith(`--${name}=`))
    ?.split('=')
    .slice(1)
    .join('=');
const file = 'content/photos/gallery.json';
const data = JSON.parse(await fs.readFile(file, 'utf8'));
if (command === 'add') {
  const source = args.find((a) => !a.startsWith('--'));
  const id = option('id');
  const alt = option('alt');
  if (!source || !id || !/^[\w-]+$/.test(id) || !alt)
    throw Error(
      '用法：npm run photo -- add /图片路径 --id=photo-id --alt=图片描述 [--caption=说明] [--category=日常]',
    );
  if (data.items.some((p) => p.id === id)) throw Error('照片 ID 已存在');
  const ext = path.extname(source).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'].includes(ext))
    throw Error('不支持的图片格式');
  await fs.mkdir('content/photos/assets', { recursive: true });
  await fs.copyFile(source, `content/photos/assets/${id}${ext}`, fs.constants.COPYFILE_EXCL);
  data.items.push({
    id,
    src: `/images/gallery/${id}${ext}`,
    alt,
    caption: option('caption') || alt,
    category: option('category') || '日常',
    origin: 'photo',
    focus: [50, 50],
  });
} else if (command === 'crop') {
  const p = data.items.find((p) => p.id === args[0]);
  const x = Number(args[1]),
    y = Number(args[2]);
  if (!p || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100)
    throw Error('用法：npm run photo -- crop photo-id x百分比 y百分比');
  p.focus = [x, y];
} else if (command === 'hero' || command === 'home' || command === 'about') {
  if (args.some((id) => !data.items.some((p) => p.id === id && !p.draft)))
    throw Error('只能选择图库中的公开照片');
  if (command === 'hero' || command === 'about') {
    if (args.length !== 1) throw Error(`${command} 需要一个照片 ID`);
    data[command] = args[0];
  } else data.home = args;
} else throw Error('命令：add / crop / hero / home / about');
await fs.writeFile(file, JSON.stringify(data, null, 2) + '\n');
console.log('图库已更新。重新构建后生效。');
