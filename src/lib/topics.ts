const TOPICS: Record<string, string[]> = {
  A2: ['Your daily routine', 'Food you love', 'Your family', 'Your favourite sport'],
  B1: ['A memorable trip', 'Films you enjoy', 'Learning something new', 'Life in your town'],
  B2: ['Social media and friendship', 'Working from home', 'Is university worth it?', 'Technology at school'],
  C1: ['Can AI be creative?', 'What makes a good leader?', 'Success and happiness', 'Cities of the future'],
  C2: ['The limits of free speech', 'Does language shape thought?', 'The ethics of progress', 'Nostalgia'],
};
export function topicOfDay(level: string, now = new Date()) {
  const list = TOPICS[level] ?? TOPICS.B1;
  return list[Math.floor(now.getTime() / 86_400_000) % list.length];
}
