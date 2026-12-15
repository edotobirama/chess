/* Premium (Razorpay, ₹99/month). Leave `enabled: false` until payments are set up (see PAYMENTS.md):
   while it is off, every feature is free and nothing is locked. */
window.PREMIUM_CONFIG = {
  enabled: false,
  price: '₹99',
  period: 'month',
  // what Premium unlocks. Remove a key to make that feature free.
  features: {
    courses: 'All opening courses: every line, with Study, Drill and the narrated lessons (the first line of each course stays free)',
    recall: 'Recall every branch: play your whole repertoire tree from memory',
    lessons: 'The full lesson curriculum: strategy, pawn structures, the endgame course, opening courses and calculation (the first lesson of each unit stays free)',
    books: 'Add your own books: PDF, EPUB and scanned pages, with every move explained',
    mine: 'Your own mistakes as puzzles, and the leaks report that shows what you get wrong most and drills it'
  }
};
