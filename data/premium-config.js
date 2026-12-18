/* Premium (Razorpay, ₹59/month). Leave `enabled: false` until payments are set up (see PAYMENTS.md):
   while it is off, every feature is free and nothing is locked. */
window.PREMIUM_CONFIG = {
  enabled: true, // website: Premium on (Razorpay)
  app: false,     // Android app (Google Play): Premium off, so nothing is locked or sold in the app. Set true to sell through Play Billing.
  price: '₹59',
  period: 'month',
  // the plans people can choose; the amounts charged come from the Razorpay plans and the Google Play products (keep them the same)
  plans: {
    yearly: { price: '₹499', period: 'year', perMonth: '₹42', save: 'Save 30%', sku: 'premium_yearly' },
    monthly: { price: '₹59', period: 'month', sku: 'premium_monthly' }
  },
  // the Android app sells through Google Play, which rounds INR prices to whole tens, so the app shows these
  appPlans: {
    yearly: { price: '₹500', period: 'year', perMonth: '₹42', save: 'Save 30%', sku: 'premium_yearly' },
    monthly: { price: '₹60', period: 'month', sku: 'premium_monthly' }
  },
  // what Premium unlocks. Remove a key to make that feature free.
  features: {
    courses: 'All opening courses: every line, with Study, Drill and the narrated lessons (the first line of each course stays free)',
    recall: 'Recall every branch: play your whole repertoire tree from memory',
    lessons: 'The full lesson curriculum: strategy, pawn structures, the endgame course, opening courses and calculation (the first lesson of each unit stays free)',
    books: 'Add your own books: PDF, EPUB and scanned pages, with every move explained',
    mine: 'Your own mistakes as puzzles, and the leaks report that shows what you get wrong most and drills it'
  }
};
