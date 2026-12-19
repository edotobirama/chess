/* Beginner track: players below 1500 get the Chess basics unit, easier puzzles and engine levels,
   beginner roadmap stages and a daily plan with board vision instead of opening drills. */
'use strict';
const Track = {
  LIMIT: 1500,
  on() { const P = Store.data && Store.data.profile; return !!P && (+P.currentRating || 1800) < this.LIMIT; },
  BASICS: { id: 'basics', n: '★', title: 'Chess basics', desc: 'Check and mate, piece values, hanging pieces, castling, special moves, mating patterns and a thinking routine. For players below 1500.' },
  // the Chess basics unit is now part of Level 1 for everyone (see CURRICULUM_UNITS)
  apply() { }
};
window.Track = Track;
