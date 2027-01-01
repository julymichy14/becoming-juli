/** "Good morning, Juli", by the clock of this device. Without a name it is just "Good morning". */
export function greet(name: string, now = new Date()) {
  const hour = now.getHours();
  const time = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
  return `Good ${time}${name ? `, ${name}` : ''}`;
}

// New International Version. Its publisher allows short quotes like these with the notice in Settings.
const verses: [words: string, place: string][] = [
  ['The desert and the parched land will be glad; the wilderness will rejoice and blossom.', 'Isaiah 35:1'],
  ['The LORD has done it this very day; let us rejoice today and be glad.', 'Psalm 118:24'],
  [
    'Flowers appear on the earth; the season of singing has come, the cooing of doves is heard in our land.',
    'Song of Songs 2:12',
  ],
  ['Be still, and know that I am God.', 'Psalm 46:10'],
  ['See how the flowers of the field grow. They do not labor or spin.', 'Matthew 6:28'],
  ['Commit to the LORD whatever you do, and he will establish your plans.', 'Proverbs 16:3'],
  ['He has made everything beautiful in its time.', 'Ecclesiastes 3:11'],
  ['They are new every morning; great is your faithfulness.', 'Lamentations 3:23'],
  ['I planted the seed, Apollos watered it, but God has been making it grow.', '1 Corinthians 3:6'],
  ['I can do all this through him who gives me strength.', 'Philippians 4:13'],
  [
    'Let us not become weary in doing good, for at the proper time we will reap a harvest if we do not give up.',
    'Galatians 6:9',
  ],
];

/** One verse for the whole day, and the next one tomorrow. `day` looks like "2027-01-02". */
export function verseFor(day: string) {
  const [words, place] = verses[(Date.parse(day) / 86_400_000) % verses.length] ?? ['', ''];
  return { words, place };
}
