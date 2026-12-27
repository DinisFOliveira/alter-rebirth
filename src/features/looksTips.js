/**
 * How to look your best: the pages of the Tips about it (see habitTips.js, which has the house rules and all the others), in
 * the order they are listed. Not all of them are a habit: a haircut or a photo is only sometimes.
 */
const BASICS = 'The basics';
const MORE = 'Going further';
/** The part with what isn't worth it, drawn differently. */
export const LEAVE = 'Leave out';
/** Third in a tip that is only good to know: there is nothing in it to do, so it can't be ticked. */
export const KNOW = 'know';

export const page = (emoji, from, basics, more = [], leave = []) => ({
  emoji,
  from,
  parts: [[BASICS, basics], [MORE, more], [LEAVE, leave]].filter(([, tips]) => tips.length),
});

export const LOOKS_TIPS = {
  'Where to start': {
    emoji: '🧭',
    from: 'The other pages, in the order it shows',
    parts: [
      ['This week', [
        ['A haircut', 'Nothing else changes a face this fast. Take a photo of what you want.'],
        ['Neckline and brows', 'Two minutes with a trimmer, and you look looked after.'],
        ['Clothes that fit', 'Take out what is too big. Clean shoes, and one good outfit you can repeat.'],
        ['Breath and smell', 'Tongue, floss, antiperspirant at night, and one or two sprays.'],
      ]],
      ['In two months', [
        ['Skin', 'Cleanser, moisturizer and SPF, every day. Judge it after eight weeks and not before.'],
        ['Sleep', 'The same hours. Eyes, skin and hunger all follow it.'],
        ['Standing taller', 'Rows and face pulls twice a week, and a screen at eye level.'],
      ]],
      ['In a year', [
        ['Getting lean', 'If you have weight to lose, about half a percent of it a week. Most of the jaw you look for is under there.'],
        ['Shoulders and back', 'In clothes they change your outline more than arms do.'],
        ['Teeth', 'Straighter and whiter, with a dentist. It is slow, and it lasts.'],
      ]],
      [LEAVE, [
        ['Everything at once', 'Two new habits a month stay. Ten on a Monday don’t.'],
        ['Comparing with the internet', 'That is a lens, a lamp and an editor. Compare with your own photo from two months ago.'],
      ]],
    ],
  },
  Skincare: {
    emoji: '🧴',
    from: 'American Academy of Dermatology',
    parts: [
      ['Morning', [
        ['Cleanser', 'Only if your skin gets oily overnight. If not, lukewarm water is enough.'],
        ['Moisturizer', 'On slightly damp skin. A light, non-comedogenic one if you get spots, a richer one if your face feels tight.'],
        ['SPF', 'Last, every morning. Two fingers’ length for the face, and don’t forget ears and neck.'],
      ]],
      ['Night', [
        ['Cleanser', 'The wash that matters: it takes off sunscreen, sweat and grease. Gentle, with your fingertips, for half a minute. Pat dry.'],
        ['Treatment', 'If you use one, it goes here, on dry skin. One at a time.'],
        ['Moisturizer', 'Straight after. On top of a treatment it also calms the irritation.'],
      ]],
      ['For your skin', [
        ['Spots', 'Benzoyl peroxide 2.5 to 5%, thin, over the whole area that breaks out and not only on the spot. It bleaches towels.'],
        ['Blackheads', 'Salicylic acid 2%, two or three nights a week.'],
        ['Spots and lines', 'A retinoid has the most proof behind it. Only at night, a pea for the whole face, twice a week at first. Ask a pharmacist or a doctor which one. Never while pregnant.'],
        ['When it stings', 'Moisturizer, then the retinoid, then moisturizer again. Or one night less a week.', KNOW],
        ['Marks that stay', 'Sunscreen first, or nothing fades. Then azelaic acid, or vitamin C in the morning. Count on 6 to 12 months.'],
        ['Dry or tight', 'A cream and not a lotion, with glycerin, hyaluronic acid, shea or petrolatum. It should say fragrance-free.'],
      ]],
      [MORE, [
        ['One new thing at a time', 'Two weeks to see if it irritates, eight before you decide whether it works.'],
        ['Pillowcase', 'Change it every week. Skin, hair and oil end up on it, and your face spends eight hours there.'],
        ['When to see a doctor', 'If spots hurt, leave marks, or are still there after three months of this.', KNOW],
      ]],
      [LEAVE, [
        ['Squeezing and rough scrubs', 'The mark they leave lasts longer than the spot.'],
        ['Ten steps', 'More products irritate more often than they help.'],
        ['Needling at home', 'Infection and scars for very little. That is for a clinic.'],
      ]],
    ],
  },
  Sunscreen: page('🌞', 'American Academy of Dermatology, World Health Organization', [
    ['How much', 'Two fingers’ length for the face and neck. With half of that, the number on the bottle isn’t true.'],
    ['Which one', 'Broad spectrum, SPF 30 or more. The best one is the one you don’t mind wearing every day.'],
    ['When', 'The last step, 15 minutes before you go out. Outdoors, again every two hours and after swimming or sweating.'],
    ['Missed spots', 'Ears, neck, eyelids, lips, a parting in the hair, the back of the hands.'],
  ], [
    ['Why bother', 'In a trial of four and a half years, the skin of who used it daily aged clearly less than that of who used it now and then.', KNOW],
    ['Clouds', 'Go by the UV index and not by the heat. From 3 up it counts, clouds or not.', KNOW],
    ['Shade first', 'From eleven to four, a hat and the shade do more than any cream.'],
  ], [
    ['Tanning', 'A tan is the skin showing damage. Self-tanner gives the colour without it.'],
    ['Tanning sprays and injections', 'Melanotan is sold without a licence and has been linked to moles that change.'],
  ]),
  Face: page('🗿', 'PLoS One, 2016; Mayo Clinic; American Dental Association', [
    ['Getting lean', 'Most of a jawline is this. In a study men looked their best at about 15% body fat, not lower. For women healthy starts at about 21%.'],
    ['Puffy in the morning', 'Salt and alcohol the night before, and too little sleep. A cold cloth for some minutes brings it down.', KNOW],
    ['Hair and beard', 'They change the shape of your face today. Look at Haircut and at Shave / beard.'],
    ['Skin', 'Even skin does more for a face than sharper bones. Three products, every day.'],
  ], [
    ['Head up', 'Bring the phone to your eyes. A chin that hangs all day hides the jaw you have.'],
    ['It isn’t even', 'Nobody’s is. You notice because the mirror shows you the other way round.', KNOW],
    ['Bite or breathing', 'Jaw that clicks, teeth that don’t meet, a nose always blocked: a dentist or an ENT doctor, not a trick.', KNOW],
  ], [
    ['Hard gum and jaw trainers', 'They can make a face wider, not sharper, and dentists see the sore joints and cracked teeth after.'],
    ['Hitting your bones', 'They don’t grow to order. What you get is swelling, broken teeth and numb skin.'],
    ['Cheap fillers', 'In the wrong place they block a blood vessel. From a doctor, or not at all.'],
  ]),
  Haircut: {
    emoji: '✂️',
    from: 'What barbers agree on',
    parts: [
      ['Your face shape', [
        ['Find yours', 'Hair back, a photo straight on. Longer than it is wide? Widest at the forehead, the cheeks or the jaw?'],
        ['Round', 'Short on the sides, height on top. A straight fringe makes it rounder.', KNOW],
        ['Long', 'Keep something on the sides, and a fringe. Not much height.', KNOW],
        ['Square', 'Nearly everything works. Very short sides sharpen it, texture on top softens it.', KNOW],
        ['Wide forehead', 'Hair to the side or a fringe, and sides that aren’t too short. A bit of beard fills the chin.', KNOW],
      ]],
      ['At the barber', [
        ['Show, don’t tell', 'Two photos, front and side, of someone with hair like yours.'],
        ['What they need to know', 'When your last cut was, and how many minutes you give it in the morning.'],
        ['Ask how it was done', 'Which product, how much, and which way it was dried.'],
        ['Book the next one', 'Before you leave. Three to five weeks, or two to three with a fade.'],
      ]],
      ['Every morning', [
        ['Start damp', 'Wet it if you slept on it. Dry hair keeps the shape of the pillow.'],
        ['Dry it into place', 'Medium heat, first against the way it falls, for volume, then where you want it.'],
        ['A pea of product', 'Rub it until it disappears in your hands. Start at the back, the fringe gets what is left.'],
      ]],
      [MORE, [
        ['Curly', 'Weight on top, cut nearly dry. Cream on wet hair, then don’t touch it until it dries.', KNOW],
        ['Thinning', 'Shorter looks thicker. Longer hair over it draws the eye there.', KNOW],
      ]],
    ],
  },
  'Hair care': page('💇', 'American Academy of Dermatology, Mayo Clinic', [
    ['Wash when it is oily', 'Every day if it needs it. Dry, thick or curly hair wants it much less often.'],
    ['Shampoo the scalp', 'And conditioner on the lengths. The other way round leaves it flat.'],
    ['The cut', 'Every three to five weeks. Take a photo, and tell the barber how much time you give it in the morning.'],
    ['Drying', 'Press with the towel, don’t rub. Dryer on medium, and not too close.'],
  ], [
    ['Dandruff', 'A shampoo with ketoconazole or zinc, twice a week, left on for three to five minutes.'],
    ['Thinning', 'See a doctor early: what works keeps hair much better than it brings it back. It has side effects and stops working when you stop.', KNOW],
  ], [
    ['Shampoos against hair loss', 'They can make it look fuller for the day. None treats the loss.'],
    ['Biotin', 'It only helps the few who lack it, and it can spoil blood tests.'],
  ]),
  'Shave / beard': page('🪒', 'American Academy of Dermatology', [
    ['After the shower', 'Warm, wet hair cuts easier. Then gel, and a minute for it to work.'],
    ['With the grain', 'In the direction it grows, without stretching the skin. Rinse the blade after each stroke.'],
    ['The blade', 'A new one every five to seven shaves, and kept dry.'],
    ['After', 'Cool water and moisturizer. Nothing with alcohol.'],
  ], [
    ['Neckline', 'About two fingers above the Adam’s apple, in a curve from ear to ear. It is what makes a beard look meant.'],
    ['Shape', 'A little shorter on the sides than on the chin makes the jaw look longer.'],
    ['Bumps', 'Let it rest some days, then an electric trimmer that doesn’t cut to the skin.', KNOW],
  ], [
    ['Digging out ingrown hairs', 'It is how one bump becomes a mark.'],
    ['Oils to grow a beard', 'They soften it. They don’t make more of it.'],
  ]),
  'Eyes & brows': page('👁️', 'Mayo Clinic, Cleveland Clinic', [
    ['Dark circles', 'Sleep first. Then allergies, and rubbing them. Some are just how your face is made.', KNOW],
    ['Puffy lids', 'One more pillow, less alcohol, and a cold cloth for a few minutes.', KNOW],
    ['Sunscreen up to there', 'That skin darkens and lines first. A mineral one stings less.'],
    ['Brows', 'Only the strays in the middle and below. Trim the long ones, brush them up, and keep them thick.'],
  ], [
    ['Red and dry', 'Every 20 minutes look at something far away, and blink. If it stays, see an optician.'],
    ['Sunglasses', 'UV400 on the label. The price says nothing about that.'],
    ['Glasses', 'As wide as your face, with your eyes in the middle and the brows just above the frame.'],
    ['Only one eye', 'Swelling or a dark circle on one side that gets worse is for a doctor.', KNOW],
  ], [
    ['Drops that whiten', 'Used every day they leave the eye redder when you stop.'],
    ['Lash serums', 'Some can darken the lid, and even the eye itself, for good.'],
  ]),
  'Brush teeth': page('🪥', 'NHS, American Association of Orthodontists', [
    ['Two minutes, twice', 'Before bed is the one that can’t fail.'],
    ['Spit, don’t rinse', 'Water washes away the fluoride that was going to protect them.'],
    ['The toothpaste', '1,350 to 1,500 ppm of fluoride. It is written on the back.'],
    ['Light hand', 'A soft brush, tilted to the gum, in small circles. Pressing wears the gums down, and they don’t grow back.'],
    ['Tongue', 'A few strokes with a scraper. A lot of bad breath starts there.'],
  ], [
    ['Cleaning', 'At the dentist once or twice a year. It takes off the stains a brush can’t.'],
    ['Whitening', 'What works is peroxide from a dentist, after a check-up. Kits sold in European shops are too weak to do much.'],
    ['Coffee and tea', 'Drink some water after. Wait half an hour to brush after anything acidic.'],
    ['Straighter teeth', 'Aligners or braces, with an orthodontist. It works at any age.'],
  ], [
    ['Charcoal and lemon', 'They look like they whiten because they wear the enamel off.'],
    ['Mewing', 'Nothing shows it changes an adult’s jaw, and orthodontists warn it can shift the bite.'],
  ]),
  Floss: page('🦷', 'NHS', [
    ['Once a day', 'At night, so nothing stays there while you sleep.'],
    ['How', 'Hug each tooth in a C shape and slide up and down, a little under the gum. Don’t snap it in.'],
    ['Bleeding', 'In the first days it is a gum that needed it, not a reason to stop. Still there after two weeks: dentist.', KNOW],
    ['Before or after brushing', 'Whichever you won’t skip.', KNOW],
  ], [
    ['Small brushes', 'Where they fit between your teeth, they usually clean better than floss.'],
    ['Water flosser', 'Good with braces or if you hate floss. Better than nothing, a bit worse than the brushes.'],
  ]),
  'Scent & breath': page('💨', 'NHS, American Academy of Dermatology', [
    ['Clean first', 'Perfume over sweat is worse than either. Shower, dry well, a clean shirt.'],
    ['One or two sprays', 'Neck and chest, right after the shower. If people notice it before you, it is too much.'],
    ['Antiperspirant', 'At night, on dry skin. That is when it works. Deodorant in the morning.'],
    ['Breath', 'Tongue once a day, floss, water. Most of it starts in the mouth and not in the stomach.'],
  ], [
    ['Try it for a day', 'On your skin, not on paper. What you smell in the shop is gone in an hour.'],
    ['By the weather', 'Fresh ones in the heat and at work, warmer and heavier ones on cold nights.'],
    ['You stop smelling it', 'After some minutes your own nose skips it. Others still do, so don’t add more.', KNOW],
    ['Gym clothes', 'Washed the same day, inside out, without softener. It traps the smell in.'],
    ['Weeks and no better', 'Breath is for the dentist, a lot of sweat for a doctor. Both have a fix.', KNOW],
  ], [
    ['Mouthwash after brushing', 'It rinses the fluoride away. Use it at another time of the day.'],
    ['Perfume in the bathroom', 'Heat and steam spoil it. A drawer keeps it for years.'],
  ]),
  Clothes: {
    emoji: '👕',
    from: 'What tailors and stylists agree on',
    parts: [
      [BASICS, [
        ['Fit first', 'The shoulder seam sits where your shoulder ends. Cheap and well fitted beats expensive and loose.'],
        ['A tailor', 'Shortening trousers or sleeves costs little and changes the most.'],
        ['Few colours', 'Navy, white, grey, black, olive and brown go with each other. One stronger piece at a time.'],
        ['Shoes', 'Clean ones. Five minutes a week with a brush and a damp cloth.'],
      ]],
      ['What to own', [
        ['Tops', 'Four plain T-shirts, a white shirt and one knit. White, navy, grey, black.'],
        ['Bottoms', 'Dark jeans without holes, and one pair of chinos. They end where the shoe starts.'],
        ['On your feet', 'Plain white trainers and one dark leather pair. That covers a wedding and a Tuesday.'],
        ['One good jacket', 'With room for the knit under it. For half of the year it is what people see.'],
      ]],
      [MORE, [
        ['The night before', 'Pick it when you aren’t in a hurry, and check the weather.'],
        ['Wash less, air more', 'Jeans and knits last longer. Gym clothes the same day, or the smell stays.'],
        ['Before you buy', 'Say three things you own that go with it. If you can’t, it stays in the shop.'],
      ]],
    ],
  },
  'Posture check': page('🧍', 'NHS', [
    ['Move often', 'The best posture is the next one. Get up every 30 to 45 minutes.'],
    ['The screen', 'Top edge at eye level, an arm away. On the phone, bring it up instead of your head down.'],
    ['Pull more', 'Rows and face pulls twice a week. A strong upper back stands straight without thinking about it.'],
    ['Chin tucks', 'Ten slow ones, as if making a double chin. Good for a neck that sticks forward.'],
  ], [
    ['Open the front', 'Chest in a doorway and hip flexors on one knee, a minute each.'],
    ['Hang', 'From a bar for 20 to 30 seconds, at the end of the workout.'],
    ['Sleep', 'On your side or back, with a pillow that keeps the neck in line.'],
  ], [
    ['Posture straps', 'They hold you while you wear them, and nothing learns.'],
    ['Heavy neck harnesses', 'Easy to hurt, slow to heal. If you train it, light and slow.'],
  ]),
  'Nails & hands': page('💅', 'American Academy of Dermatology', [
    ['After the shower', 'Soft nails cut clean. Hands almost straight with rounded corners, toes straight across.'],
    ['Cuticles', 'Push them back, don’t cut them: they keep infections out.'],
    ['Hand cream', 'By the sink, and one time before bed.'],
  ], [
    ['Biting', 'Keep them short and use a bitter polish. It works by catching you doing it.', KNOW],
    ['Calluses', 'File them down when they get thick. Torn ones cost you a week of pulling.'],
  ]),
  Shower: page('🚿', 'American Academy of Dermatology', [
    ['Lukewarm and short', 'Five to ten minutes. Hot water strips the oil that keeps skin soft.'],
    ['Soap where it matters', 'Armpits, groin and feet. The rest is mostly fine with water.'],
    ['Moisturizer', 'In the first three minutes, over damp skin.'],
  ], [
    ['Antiperspirant', 'It works better put on at night, on dry skin. Deodorant in the morning.'],
    ['Towel', 'Hang it open, and change it every three or four uses. A separate one for the face.'],
    ['Spots on the back', 'Shower right after training, and let a benzoyl peroxide wash sit for two minutes.', KNOW],
  ]),
  Presence: page('🗣️', 'Royal Society Open Science, 2016; Harvard, 2017', [
    ['Eye contact', 'About three seconds at a time is what people like. Then look to the side, not down.'],
    ['Slower', 'Finish the sentence, and let a second of silence be. Rushing is what sounds nervous.'],
    ['Stand still', 'Weight on both feet, hands where people see them.'],
    ['Ask again', 'A second question about what they just said. In a study, those who do it were liked more.'],
  ], [
    ['Names', 'Say it when you hear it, and again when you leave.'],
    ['Hear yourself', 'Record two minutes of reading aloud. You find the hurry, and the ends of words you swallow.'],
    ['Five minutes early', 'Nobody looks good in a hurry.'],
  ], [
    ['Playing it cold', 'It comes across as rude or shy, not as sure of yourself.'],
  ]),
  Photos: page('🤳', 'JAMA Facial Plastic Surgery, 2018', [
    ['Step back', 'At arm’s length a nose looks about 30% wider than from a metre and a half. Stand further away and zoom in.'],
    ['A window', 'Facing it, a little to the side. A lamp above puts shadows under your eyes.'],
    ['Eye level', 'And the chin slightly forward and down. It feels odd and looks right.'],
    ['Let someone else', 'Or a timer. Talk, move, take thirty, keep one.'],
  ], [
    ['It looks like someone else', 'You know your face from the mirror, the other way round. Only you see the difference.', KNOW],
    ['Wipe the lens', 'It has been in your pocket all day.'],
  ], [
    ['Judging yourself by selfies', 'It is a wide lens, too close. Nobody who talks to you sees that face.'],
    ['Filters', 'You end up competing with someone who doesn’t exist.'],
  ]),
};
