/** "Good morning, Juli", by the clock of this device. Without a name it is just "Good morning". */
export function greet(name: string, now = new Date()) {
  const hour = now.getHours();
  const time = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
  return `Good ${time}${name ? `, ${name}` : ''}`;
}

// King James Version
const verses: [words: string, place: string][] = [
  ['The desert shall rejoice, and blossom as the rose.', 'Isaiah 35:1'],
  ['This is the day which the LORD hath made; we will rejoice and be glad in it.', 'Psalm 118:24'],
  ['The flowers appear on the earth; the time of the singing of birds is come.', 'Song of Solomon 2:12'],
  ['Be still, and know that I am God.', 'Psalm 46:10'],
  ['Consider the lilies of the field, how they grow; they toil not, neither do they spin.', 'Matthew 6:28'],
  ['Commit thy works unto the LORD, and thy thoughts shall be established.', 'Proverbs 16:3'],
  ['He hath made every thing beautiful in his time.', 'Ecclesiastes 3:11'],
  ['They are new every morning: great is thy faithfulness.', 'Lamentations 3:23'],
  ['I have planted, Apollos watered; but God gave the increase.', '1 Corinthians 3:6'],
  ['I can do all things through Christ which strengtheneth me.', 'Philippians 4:13'],
  ['In due season we shall reap, if we faint not.', 'Galatians 6:9'],
];

/** One verse for the whole day, and the next one tomorrow. `day` looks like "2027-01-02". */
export function verseFor(day: string) {
  const [words, place] = verses[(Date.parse(day) / 86_400_000) % verses.length] ?? ['', ''];
  return { words, place };
}
