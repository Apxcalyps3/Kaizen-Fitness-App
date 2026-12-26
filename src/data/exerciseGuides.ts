export interface ExerciseGuide {
  steps: string[];
  commonMistake: string;
}

export const EXERCISE_GUIDES: Record<string, ExerciseGuide> = {
  // Chest
  'ex-bench-press': {
    steps: [
      'Lie flat with eyes under the bar, feet planted firmly, and shoulder blades pinched back.',
      'Grip just wider than shoulders, unrack, and lower the bar smoothly to mid-chest.',
      'Press the bar back up and slightly toward your shoulders until elbows lock out.',
    ],
    commonMistake: 'Flaring elbows out to 90° or bouncing the bar off your chest.',
  },
  'ex-incline-db-press': {
    steps: [
      'Set the bench to 30° and hold dumbbells above your shoulders with wrists stacked.',
      'Lower the bells under control until upper arms are slightly below chest level.',
      'Drive up along a gentle arc without clanking the dumbbells together.',
    ],
    commonMistake: 'Setting the bench too upright (45°–60°), turning it into a shoulder press.',
  },
  'ex-db-bench-press': {
    steps: [
      'Kick the dumbbells up onto your chest, plant your feet, and retract your shoulders.',
      'Lower the dumbbells outside your chest with elbows around a 45° angle.',
      'Press straight up to full extension while squeezing your chest at the top.',
    ],
    commonMistake: 'Dropping the weights too fast or losing wrist neutrality at the bottom.',
  },
  'ex-push-ups': {
    steps: [
      'Place hands slightly wider than shoulders and form a straight line from head to heels.',
      'Lower your chest toward the floor while keeping elbows angled about 45°.',
      'Push the floor away firmly until arms are straight without sagging your hips.',
    ],
    commonMistake: 'Letting your lower back sag or flaring elbows straight out to the sides.',
  },
  'ex-diamond-push-ups': {
    steps: [
      'Form a diamond under your chest with index fingers and thumbs touching.',
      'Brace your core and lower your sternum toward your hands with elbows close.',
      'Press smoothly back to lockout, focusing on triceps and inner chest tension.',
    ],
    commonMistake: 'Letting hips pike upward or cutting the range of motion short.',
  },
  'ex-plyo-push-ups': {
    steps: [
      'Set up in a strong push-up plank with hands planted slightly outside shoulders.',
      'Lower swiftly under control to load your chest, shoulders, and triceps.',
      'Explode upward so your hands leave the floor, then absorb the landing into the next rep.',
    ],
    commonMistake: 'Landing with locked elbows or collapsing your lower back on impact.',
  },
  'ex-cable-fly': {
    steps: [
      'Set pulleys near chest height, grab handles, and step forward into a staggered stance.',
      'Keep a slight soft bend in your elbows and open arms wide until chest stretches.',
      'Sweep handles together in front of your sternum and squeeze for one second.',
    ],
    commonMistake: 'Bending elbows deeply and turning the fly into a heavy chest press.',
  },
  'ex-chest-dips': {
    steps: [
      'Support yourself on parallel bars with straight arms and lean your torso slightly forward.',
      'Lower until your upper arms reach parallel or just below, keeping shoulders packed down.',
      'Press upward smoothly back to the top without letting shoulders shrug.',
    ],
    commonMistake: 'Dropping too deep into an uncomfortable shoulder stretch under fatigue.',
  },
  'ex-machine-chest-press': {
    steps: [
      'Adjust the seat so handles align with your mid-chest and keep your back flat on the pad.',
      'Press forward smoothly until arms are nearly extended without locking out harshly.',
      'Return slowly under control until handles approach chest depth without slamming the stack.',
    ],
    commonMistake: 'Rolling shoulders forward off the pad at the end of the press.',
  },
  'ex-close-grip-bench': {
    steps: [
      'Lie flat and grip the bar roughly shoulder-width apart with wrists stacked straight.',
      'Lower the bar cleanly to your lower chest while keeping elbows tucked near your ribs.',
      'Press up powerfully until your triceps reach full lockout.',
    ],
    commonMistake: 'Placing hands too close together, which strains the wrists unnecessarily.',
  },
  'ex-decline-push-ups': {
    steps: [
      'Elevate your feet on a sturdy bench or box and place hands slightly wider than shoulders.',
      'Brace abs and glutes so your body forms a straight downward line.',
      'Lower your upper chest near the floor, then press back up with full control.',
    ],
    commonMistake: 'Allowing the lower back to arch deeply as you fatigue.',
  },
  'ex-incline-push-ups': {
    steps: [
      'Place hands firmly on a stable bench or box slightly wider than shoulder-width.',
      'Walk feet back into a tight plank with glutes squeezed and neck neutral.',
      'Lower your chest to the edge of the bench, then press straight back up.',
    ],
    commonMistake: 'Leading with your chin or hips instead of keeping the whole body rigid.',
  },
  'ex-db-chest-fly': {
    steps: [
      'Lie flat holding dumbbells above your chest with palms facing each other.',
      'Keep a soft bend in elbows and arc weights outward until you feel a chest stretch.',
      'Squeeze your chest to bring dumbbells back up along the same wide arc.',
    ],
    commonMistake: 'Going too heavy and letting shoulders drop below bench height painfully.',
  },
  'ex-archer-push-ups': {
    steps: [
      'Start in a wide push-up stance with fingertips angled slightly outward.',
      'Lower toward one hand while keeping the opposite arm straight out to the side.',
      'Press back to center and alternate sides under steady, controlled tempo.',
    ],
    commonMistake: 'Twisting the torso away from the working side during the descent.',
  },
  'ex-clap-push-ups': {
    steps: [
      'Take a strong push-up position with hands under shoulders and core braced tight.',
      'Lower smoothly to load power, then drive explosively upward off the ground.',
      'Clap quickly at peak height and land immediately with soft elbows to absorb force.',
    ],
    commonMistake: 'Attempting reps when fatigued, risking wrist or face impact on landing.',
  },

  // Back
  'ex-pull-ups': {
    steps: [
      'Hang from the bar with an overhand grip slightly wider than shoulders.',
      'Pull your shoulders down first, then drive elbows toward your ribs until chin clears the bar.',
      'Lower slowly to a full controlled dead hang between repetitions.',
    ],
    commonMistake: 'Kipping with the legs or stopping halfway down on each rep.',
  },
  'ex-chin-ups': {
    steps: [
      'Grab the bar with a shoulder-width underhand (supinated) grip from a full hang.',
      'Brace your core and pull your chest toward the bar by driving elbows downward.',
      'Lower smoothly back to straight arms before beginning the next rep.',
    ],
    commonMistake: 'Curling the wrists inward or swinging knees upward for momentum.',
  },
  'ex-inverted-row': {
    steps: [
      'Hang beneath a waist-high bar with heels on the floor and body rigid.',
      'Retract your shoulder blades and pull your lower chest straight up to the bar.',
      'Pause briefly at the top, then lower slowly back to full arm extension.',
    ],
    commonMistake: 'Letting hips sag toward the ground instead of maintaining a plank line.',
  },
  'ex-lat-pulldown': {
    steps: [
      'Lock thighs snugly under the pad and grip the wide bar outside shoulder width.',
      'Lean back slightly, keep chest tall, and pull the bar down to your upper chest.',
      'Extend arms slowly back overhead until your lats reach a full stretch.',
    ],
    commonMistake: 'Leaning way back and yanking the bar down with bodyweight momentum.',
  },
  'ex-barbell-row': {
    steps: [
      'Hinge at the hips to about 45° with a flat back and grip the bar outside knees.',
      'Pull the barbell toward your lower ribcage/belly button by driving elbows back.',
      'Lower with control without losing your braced hip-hinge posture.',
    ],
    commonMistake: 'Rounding the lower back or jerking upright on every repetition.',
  },
  'ex-db-row': {
    steps: [
      'Brace one knee and hand on a flat bench with a neutral spine and flat shoulders.',
      'Pull the dumbbell toward your hip in a gentle arc, keeping your elbow close.',
      'Lower smoothly to a full lat stretch without twisting your torso.',
    ],
    commonMistake: 'Shrugging the shoulder up to the ear or rotating your chest open to cheat.',
  },
  'ex-seated-cable-row': {
    steps: [
      'Sit tall on the bench with knees slightly bent and grip the handle with straight arms.',
      'Pull the handle to your lower ribs while squeezing your shoulder blades together.',
      'Extend arms smoothly forward, letting shoulders protract slightly before the next rep.',
    ],
    commonMistake: 'Swinging the torso excessively forward and backward like a seesaw.',
  },
  'ex-face-pull': {
    steps: [
      'Attach a rope at upper-chest or eye height and grasp it with thumbs pointing back.',
      'Step back into a staggered stance and pull the rope toward your forehead.',
      'Externally rotate hands outward so thumbs end behind your ears, then return slowly.',
    ],
    commonMistake: 'Using too much weight and shrugging your upper traps instead of rear delts.',
  },
  'ex-t-bar-row': {
    steps: [
      'Rest your chest firmly against the pad and grab the neutral or wide handles.',
      'Pull elbows smoothly back and up while squeezing the mid-back hard at the top.',
      'Lower with full control until arms straighten without lifting your chest off the pad.',
    ],
    commonMistake: 'Lifting your chest off the pad to heave extra weight upward.',
  },
  'ex-wide-grip-pull-ups': {
    steps: [
      'Take a wide overhand grip on the bar and engage your lats from a controlled hang.',
      'Pull elbows down and outward to raise your upper chest toward the bar.',
      'Lower smoothly all the way down without swinging between repetitions.',
    ],
    commonMistake: 'Going excessively wide and drastically cutting your range of motion.',
  },
  'ex-neutral-lat-pulldown': {
    steps: [
      'Attach a close or medium neutral-grip handle and sit securely under the leg pads.',
      'Pull elbows straight down along your sides toward your hips, keeping chest tall.',
      'Control the return overhead until your lats open completely.',
    ],
    commonMistake: 'Pulling with biceps only while rounding the upper shoulders forward.',
  },
  'ex-pendlay-row': {
    steps: [
      'Set the bar on the floor and hinge until your torso is nearly parallel with the ground.',
      'Explode the barbell up to your lower chest while keeping back angle completely still.',
      'Lower the bar cleanly back to a dead stop on the floor before the next rep.',
    ],
    commonMistake: 'Standing up slightly during the pull instead of staying parallel to the floor.',
  },
  'ex-straight-arm-pulldown': {
    steps: [
      'Set a straight bar or rope high and step back with arms nearly straight overhead.',
      'Hinge slightly forward and sweep the bar down in an arc toward your upper thighs.',
      'Pause briefly, squeezing your lats, then raise slowly back to a stretch.',
    ],
    commonMistake: 'Bending the elbows into a tricep pushdown instead of isolating the lats.',
  },
  'ex-muscle-ups': {
    steps: [
      'Start with a strong false or full grip and initiate a high explosive pull-up.',
      'Drive the bar to your lower chest while throwing shoulders over the bar cleanly.',
      'Transition smoothly into a dip and press to full straight-arm lockout above.',
    ],
    commonMistake: 'Transitioning one elbow at a time ("chicken-winging"), stressing the shoulders.',
  },
  'ex-explosive-pull-ups': {
    steps: [
      'Begin from a dead hang with a firm overhand grip and tight core.',
      'Pull downward as fast as possible so your chest rises near or above the bar.',
      'Control the eccentric descent to protect elbows before resetting for the next rep.',
    ],
    commonMistake: 'Swinging legs wildly to fake height instead of generating crisp lat speed.',
  },
  'ex-weighted-pull-ups': {
    steps: [
      'Secure the weight belt or dumbbell snugly between ankles without letting it swing.',
      'Set shoulders down and pull smoothly until your chin clears the bar cleanly.',
      'Lower with steady control all the way to straight arms before repeating.',
    ],
    commonMistake: 'Adding load before mastering clean full-ROM bodyweight pull-ups.',
  },

  // Legs
  'ex-barbell-squat': {
    steps: [
      'Rack the bar across your upper traps, brace your belly, and step back to shoulder-width.',
      'Sit hips back and down while tracking knees smoothly over your toes.',
      'Drive evenly through mid-foot and heels to stand tall without knees caving in.',
    ],
    commonMistake: 'Collapsing knees inward or letting your chest pitch forward on the ascent.',
  },
  'ex-bodyweight-squat': {
    steps: [
      'Stand with feet roughly shoulder-width apart and toes turned slightly outward.',
      'Hinge hips back and bend knees to lower until thighs reach parallel or below.',
      'Push through your full feet to return to standing with glutes gently squeezed.',
    ],
    commonMistake: 'Rising onto your toes with heels lifting off the floor at the bottom.',
  },
  'ex-bulgarian-split-squat': {
    steps: [
      'Place the top of your back foot on a bench and step the front foot forward firmly.',
      'Lower your back knee toward the floor while keeping slight forward torso lean.',
      'Drive through your front heel and mid-foot to rise smoothly back to start.',
    ],
    commonMistake: 'Standing too close to the bench so the front heel lifts and knee jams forward.',
  },
  'ex-glute-bridge': {
    steps: [
      'Lie on your back with knees bent, feet hip-width apart, and heels close to glutes.',
      'Drive through your heels to lift hips until shoulders, hips, and knees align.',
      'Squeeze glutes firmly for one second, then lower hips under control.',
    ],
    commonMistake: 'Overarching the lower back at the top instead of squeezing through the glutes.',
  },
  'ex-jump-squats': {
    steps: [
      'Drop into a quarter-to-half squat with chest proud and arms swinging backward.',
      'Explode upward by extending ankles, knees, and hips while swinging arms overhead.',
      'Land softly through balls of feet to heels, sinking right into the next squat.',
    ],
    commonMistake: 'Landing stiff-legged with loud impact or allowing knees to buckle inward.',
  },
  'ex-box-jumps': {
    steps: [
      'Stand an arm’s length from a sturdy box, hinge slightly, and swing arms back.',
      'Jump explosively onto the box, tucking knees neatly to land softly in a half squat.',
      'Stand fully tall on top, then step down one foot at a time to reset.',
    ],
    commonMistake: 'Jumping backwards off the box instead of stepping down safely.',
  },
  'ex-lunge-jumps': {
    steps: [
      'Start in a balanced split stance with both knees bent around 90°.',
      'Drive powerfully upward through both legs, switching feet cleanly mid-air.',
      'Land softly in the opposite lunge with torso upright and front knee aligned.',
    ],
    commonMistake: 'Crashing the back knee into the floor on landing.',
  },
  'ex-broad-jumps': {
    steps: [
      'Stand tall, swing arms back, and load hips into a shallow athletic squat.',
      'Propel yourself forward explosively using both legs and a vigorous arm drive.',
      'Land softly on both feet with knees bent to absorb momentum and stabilize.',
    ],
    commonMistake: 'Landing with locked knees or letting your weight pitch onto your toes only.',
  },
  'ex-skater-hops': {
    steps: [
      'Shift onto one leg with knee softly bent and chest slightly hinged forward.',
      'Push laterally across to the opposite foot, swinging arms for athletic balance.',
      'Stick the landing softly for a beat before bounding cleanly back across.',
    ],
    commonMistake: 'Rushing side-to-side without stabilizing the landing knee over the foot.',
  },
  'ex-tuck-jumps': {
    steps: [
      'Load into a quick quarter squat with feet hip-width apart and torso tall.',
      'Jump straight up and pull both knees sharply toward your chest at peak height.',
      'Extend legs smoothly to land softly on mid-foot before resetting cleanly.',
    ],
    commonMistake: 'Folding the chest down to meet the knees instead of lifting knees upward.',
  },
  'ex-goblet-squat': {
    steps: [
      'Hold a dumbbell or kettlebell vertically against your chest with elbows tucked.',
      'Squat straight down between your knees while keeping your chest upright.',
      'Pause briefly at the bottom, then push through mid-foot to stand back up.',
    ],
    commonMistake: 'Letting the weight drift forward away from your chest during the descent.',
  },
  'ex-rdl': {
    steps: [
      'Stand tall holding the bar near thighs with shoulders packed and slight knee bend.',
      'Push hips straight backward, sliding the bar closely down your thighs and shins.',
      'Stop once you feel a deep hamstring stretch, then drive hips forward to stand.',
    ],
    commonMistake: 'Rounding the lower back or bending knees deeply like a conventional squat.',
  },
  'ex-db-rdl': {
    steps: [
      'Hold dumbbells in front of thighs with a braced core and soft bend in the knees.',
      'Hinge hips back smoothly, keeping dumbbells hugging closely to your legs.',
      'Drive hips forward and squeeze glutes to return cleanly to tall standing posture.',
    ],
    commonMistake: 'Letting the dumbbells drift far forward in front of your shins.',
  },
  'ex-leg-press': {
    steps: [
      'Place feet shoulder-width on the sled and keep lower back and glutes pressed to the seat.',
      'Release safeties and lower the sled until knees bend past 90° without hips curling.',
      'Press powerfully through heels and mid-foot without snapping knees fully locked.',
    ],
    commonMistake: 'Lowering so far that your tailbone peels off the back pad.',
  },
  'ex-walking-lunge': {
    steps: [
      'Hold dumbbells at your sides and step forward into a comfortable long stride.',
      'Lower until both knees reach roughly 90° while keeping torso tall and steady.',
      'Push forcefully through the front foot to step smoothly into the next lunge.',
    ],
    commonMistake: 'Walking on a tightrope stance instead of keeping feet hip-width apart.',
  },
  'ex-leg-curl': {
    steps: [
      'Adjust the pad so your knee joint lines up cleanly with the machine pivot point.',
      'Secure the thigh pad tightly and curl the lower pad smoothly beneath the seat.',
      'Return slowly under tension without letting the weight stack slam down.',
    ],
    commonMistake: 'Lifting hips off the seat or rushing the eccentric return phase.',
  },
  'ex-calf-raise': {
    steps: [
      'Stand with balls of feet on the edge of a step and heels free to drop below.',
      'Lower smoothly into a deep calf stretch for a full second.',
      'Drive straight up onto your big toes, pause hard at the top, and repeat.',
    ],
    commonMistake: 'Bouncing rapidly through partial reps without pausing at the bottom stretch.',
  },
  'ex-conventional-deadlift': {
    steps: [
      'Stand with mid-foot under the bar, hinge to grip outside shins, and flatten your back.',
      'Take slack out of the bar, brace hard, and push the floor away with your legs.',
      'Lock out tall with glutes squeezed, then hinge hips back to lower cleanly to the floor.',
    ],
    commonMistake: 'Jerking the bar off the floor with a rounded lower back.',
  },
  'ex-sumo-deadlift': {
    steps: [
      'Take a wide stance with toes angled out, grip inside knees, and keep chest lifted.',
      'Wedge hips close to the bar, push knees outward, and brace your torso rigidly.',
      'Drive straight upward through your feet until hips and knees lock out tall.',
    ],
    commonMistake: 'Letting knees collapse inward off the floor during the initial pull.',
  },
  'ex-front-squat': {
    steps: [
      'Rest the bar across your front delts with elbows driven high (clean or cross grip).',
      'Brace core tightly and squat straight down while keeping torso as vertical as possible.',
      'Drive elbows up as you push through mid-foot to stand back tall.',
    ],
    commonMistake: 'Dropping elbows downward, which causes the upper back to round and bar to roll.',
  },
  'ex-single-leg-rdl': {
    steps: [
      'Stand on one softly bent leg holding a dumbbell in the opposite or both hands.',
      'Hinge at the hips while extending the free leg straight behind you for balance.',
      'Keep hips square to the floor and squeeze the standing glute to return tall.',
    ],
    commonMistake: 'Opening the elevated hip outward toward the ceiling instead of staying level.',
  },
  'ex-step-ups': {
    steps: [
      'Place one full foot squarely on a knee-high box or bench holding dumbbells.',
      'Lean slightly forward and drive through the elevated heel to stand straight up.',
      'Lower back down slowly and quietly without pushing off hard with the back foot.',
    ],
    commonMistake: 'Launching upward off the floor leg instead of loading the working front leg.',
  },
  'ex-seated-calf-raise': {
    steps: [
      'Sit with knees tucked under the pad and balls of feet firmly on the platform edge.',
      'Release the safety catch and drop heels into a deep controlled stretch.',
      'Press smoothly up as high as possible onto your toes and pause briefly.',
    ],
    commonMistake: 'Using momentum to bounce the knees up and down rapidly.',
  },
  'ex-pistol-squats': {
    steps: [
      'Balance on one leg and extend the opposite leg straight out in front of you.',
      'Reach arms forward for counterbalance and lower smoothly into a deep single-leg squat.',
      'Drive firmly through the full standing foot to rise back up without twisting.',
    ],
    commonMistake: 'Letting the heel lift off the ground or collapsing the standing knee inward.',
  },
  'ex-depth-jumps': {
    steps: [
      'Stand on a low box (12–18 in) and step calmly off with one foot leading.',
      'Land briefly on both feet together and immediately rebound vertically as high as possible.',
      'Absorb the second landing softly and take full rest between crisp sets.',
    ],
    commonMistake: 'Jumping off a box that is too tall, causing slow ground contact and heavy joint stress.',
  },
  'ex-single-leg-hops': {
    steps: [
      'Stand on one leg with knee softly bent, core braced, and arms ready to drive.',
      'Hop forward or vertically with crisp ankle stiffness, staying balanced mid-air.',
      'Land quietly on the ball of the same foot and stabilize before the next hop.',
    ],
    commonMistake: 'Letting the knee cave inward (valgus) upon landing.',
  },

  // Shoulders
  'ex-ohp': {
    steps: [
      'Grip the bar just outside shoulders, rest it on upper chest, and squeeze glutes tight.',
      'Tuck your chin slightly and press the bar straight overhead close to your face.',
      'Push your head gently through at the top with stacked wrists, then lower smoothly.',
    ],
    commonMistake: 'Overarching the lower back to press the weight up like an incline bench.',
  },
  'ex-pike-push-ups': {
    steps: [
      'Start in a downward-dog inverted V with hands shoulder-width and hips pushed high.',
      'Bend elbows back slightly and lower the crown of your head forward past your fingertips.',
      'Press firmly back up until arms lock out and shoulders stack over your hands.',
    ],
    commonMistake: 'Lowering straight down between hands instead of angling slightly forward.',
  },
  'ex-db-shoulder-press': {
    steps: [
      'Sit on an upright bench with back supported and hold dumbbells at ear level.',
      'Press weights smoothly overhead until arms straighten without clanking bells.',
      'Lower slowly back down with elbows positioned slightly forward of your shoulders.',
    ],
    commonMistake: 'Flaring elbows completely flat out to the sides or arching off the pad.',
  },
  'ex-lateral-raise': {
    steps: [
      'Stand tall holding light dumbbells slightly in front of your hips with soft elbows.',
      'Raise arms out to the sides in a slight forward angle until parallel with the floor.',
      'Pause briefly at shoulder height, then lower slowly under full control.',
    ],
    commonMistake: 'Using heavy momentum and shrugging your upper traps upward.',
  },
  'ex-cable-lateral-raise': {
    steps: [
      'Set the pulley at wrist height, stand sideways, and grab the handle across your body.',
      'Sweep your arm smoothly out to the side until it reaches shoulder height.',
      'Control the return across your thighs keeping constant cable tension.',
    ],
    commonMistake: 'Twisting your torso sideways to swing the handle upward.',
  },
  'ex-rear-delt-fly': {
    steps: [
      'Hinge forward strongly at the hips with a flat back and dumbbells hanging below chest.',
      'Keep soft elbows and sweep weights out wide focusing on the backs of your shoulders.',
      'Squeeze rear delts briefly at the top, then lower slowly without swinging.',
    ],
    commonMistake: 'Pinching shoulder blades excessively and letting upper traps dominate.',
  },
  'ex-arnold-press': {
    steps: [
      'Sit tall holding dumbbells at chin height with palms facing directly toward you.',
      'As you press overhead, smoothly rotate palms outward until facing forward at the top.',
      'Reverse the rotation cleanly on the way back down to chin height.',
    ],
    commonMistake: 'Rotating too fast and rushing the movement with heavy bouncing weights.',
  },
  'ex-handstand-push-ups': {
    steps: [
      'Kick up cleanly against a wall with hands placed just outside shoulder width.',
      'Brace abs and glutes tightly, lowering your head smoothly in front of your hands.',
      'Drive through your palms back up to full straight-arm overhead lockout.',
    ],
    commonMistake: 'Allowing the lower back to sag heavily against the wall ("banana back").',
  },
  'ex-db-front-raise': {
    steps: [
      'Stand tall holding dumbbells across your thighs with arms nearly straight.',
      'Raise one or both bells smoothly in front of you up to shoulder height.',
      'Lower under steady control without swinging your torso backward.',
    ],
    commonMistake: 'Leaning backward to heave heavier dumbbells above eye level.',
  },
  'ex-upright-row': {
    steps: [
      'Hold the barbell slightly wider than shoulder-width against your thighs.',
      'Pull elbows smoothly outward and upward until upper arms approach parallel.',
      'Lower the bar down closely along your torso with full control.',
    ],
    commonMistake: 'Using a very narrow grip and pulling above shoulder height, pinching the shoulders.',
  },
  'ex-single-arm-shoulder-press': {
    steps: [
      'Hold one dumbbell at shoulder height while keeping feet planted and core braced rigid.',
      'Press vertically overhead without leaning sideways toward the opposite hip.',
      'Lower smoothly back to shoulder height with elbow tucked slightly forward.',
    ],
    commonMistake: 'Allowing your ribcage to tilt or twist sideways under the single-sided load.',
  },

  // Arms
  'ex-barbell-curl': {
    steps: [
      'Stand tall holding the barbell shoulder-width with elbows pinned near your ribs.',
      'Curl the bar smoothly upward toward your shoulders using strictly your biceps.',
      'Lower slowly back to full arm extension before initiating the next rep.',
    ],
    commonMistake: 'Swinging hips forward and leaning back to heave the bar up.',
  },
  'ex-hammer-curl': {
    steps: [
      'Hold dumbbells at your sides with palms facing inward (neutral grip).',
      'Keep elbows quiet by your torso and curl weights straight toward your shoulders.',
      'Lower smoothly to straight arms while maintaining neutral wrist alignment.',
    ],
    commonMistake: 'Drifting elbows forward and letting the front delts take over the lift.',
  },
  'ex-incline-db-curl': {
    steps: [
      'Set a bench to roughly 45° and let arms hang straight down behind your torso.',
      'Curl dumbbells smoothly upward while keeping elbows anchored pointing at the floor.',
      'Squeeze biceps at the top, then lower all the way into a gentle stretch.',
    ],
    commonMistake: 'Sliding elbows forward off the vertical line during the upward curl.',
  },
  'ex-tricep-bench-dips': {
    steps: [
      'Grip the edge of a sturdy bench behind you with legs extended or knees bent.',
      'Keep your back close to the bench and bend elbows straight back to roughly 90°.',
      'Press through your palms to lock out arms cleanly at the top.',
    ],
    commonMistake: 'Drifting hips far forward away from the bench and straining the shoulders.',
  },
  'ex-tricep-pushdown': {
    steps: [
      'Attach a rope or bar high, stand tall, and pin elbows securely against your sides.',
      'Push the handle downward until arms straighten fully, flaring the rope at the bottom.',
      'Let forearms rise slowly back past 90° without moving your upper arms.',
    ],
    commonMistake: 'Leaning over the stack and pushing down with bodyweight and shoulder motion.',
  },
  'ex-overhead-tricep-ext': {
    steps: [
      'Attach a rope low or mid height, face away, and step into a staggered stance.',
      'Hold the rope overhead with elbows bent back and pointing forward.',
      'Extend arms straight ahead smoothly, then lower slowly into a full tricep stretch.',
    ],
    commonMistake: 'Flaring elbows far outward and arching your lower back excessively.',
  },
  'ex-skull-crushers': {
    steps: [
      'Lie flat holding dumbbells above your shoulders with palms facing each other.',
      'Bend only at the elbows to lower the weights smoothly beside your temples.',
      'Extend arms cleanly back up to the starting position squeezing triceps.',
    ],
    commonMistake: 'Letting upper arms rock back and forth aggressively during heavy reps.',
  },
  'ex-preacher-curl': {
    steps: [
      'Seat yourself snugly so armpits rest comfortably over the top edge of the angled pad.',
      'Grip the bar and lower under control until arms are nearly extended without snapping.',
      'Curl smoothly back up squeezing biceps hard without lifting elbows off the pad.',
    ],
    commonMistake: 'Dropping quickly into hyperextended elbows at the bottom stretch.',
  },
  'ex-concentration-curl': {
    steps: [
      'Sit on a bench edge, brace the back of your working upper arm against your inner thigh.',
      'Curl the dumbbell smoothly toward your shoulder with palm facing upward.',
      'Pause briefly at peak contraction, then lower steadily to full extension.',
    ],
    commonMistake: 'Pulling the torso upright or lifting the shoulder to swing the dumbbell.',
  },
  'ex-reverse-tricep-pushdown': {
    steps: [
      'Grab the straight bar with an underhand (palms-up) shoulder-width grip.',
      'Keep elbows locked near your ribs and press downward to full lockout.',
      'Return smoothly back up to forearm-parallel without letting wrists fold back.',
    ],
    commonMistake: 'Using too much weight and bending wrists backward under load.',
  },
  'ex-weighted-dips': {
    steps: [
      'Attach weight securely, step onto parallel bars, and lock arms upright with neutral spine.',
      'Keep torso relatively upright and lower elbows straight back to about 90°.',
      'Drive powerfully upward to full lockout without shrugging shoulders at the top.',
    ],
    commonMistake: 'Dropping carelessly into the bottom position without controlled deceleration.',
  },

  // Core
  'ex-plank': {
    steps: [
      'Support yourself on forearms and toes with elbows stacked directly beneath shoulders.',
      'Squeeze glutes, quads, and abs while gently tucking your pelvis under.',
      'Hold steady breathing evenly without letting hips sag or pike upward.',
    ],
    commonMistake: 'Holding your breath or letting your lower back arch toward the floor.',
  },
  'ex-hollow-body-hold': {
    steps: [
      'Lie on your back and press your lower spine firmly flush against the floor.',
      'Lift shoulder blades and straight legs slightly off the mat with arms overhead.',
      'Hold steady tension with smooth shallow breaths and zero lower-back gap.',
    ],
    commonMistake: 'Letting the lower back arch off the floor when extending legs too low.',
  },
  'ex-superman-hold': {
    steps: [
      'Lie face down with arms extended overhead and legs straight behind you.',
      'Squeeze glutes and upper back to gently lift chest, arms, and thighs off the mat.',
      'Keep gaze down to maintain a neutral neck and breathe calmly throughout the hold.',
    ],
    commonMistake: 'Craning your neck straight upward instead of looking at the floor.',
  },
  'ex-hanging-leg-raise': {
    steps: [
      'Hang straight from a pull-up bar with shoulders lightly engaged and legs together.',
      'Curl your pelvis upward to bring knees or straight legs cleanly past hip height.',
      'Lower slowly to full hang without swinging backward on momentum.',
    ],
    commonMistake: 'Simply lifting knees with hip flexors without curling the pelvis upward.',
  },
  'ex-cable-crunch': {
    steps: [
      'Kneel below a high rope pulley and hold the rope snugly beside your temples.',
      'Fix hips in place and curl your ribcage down smoothly toward your pelvis.',
      'Pause squeezing abs hard, then uncurl smoothly with control back to start.',
    ],
    commonMistake: 'Sitting hips back toward your heels and pulling down with bodyweight.',
  },
  'ex-dead-bug': {
    steps: [
      'Lie on your back with arms straight up and knees bent at 90° directly over hips.',
      'Press your lower back firmly into the floor and slowly extend opposite arm and leg.',
      'Exhale and return smoothly to start before alternating cleanly to the other side.',
    ],
    commonMistake: 'Rushing repetitions and letting the lower back pop off the floor.',
  },
  'ex-russian-twist': {
    steps: [
      'Sit leaning back around 45° with chest proud and feet lightly lifted or grounded.',
      'Hold a kettlebell or weight close to your ribs and rotate shoulders smoothly side to side.',
      'Tap lightly near each hip while keeping lower body calm and steady.',
    ],
    commonMistake: 'Swinging only the arms back and forth without rotating the ribcage.',
  },
  'ex-side-plank': {
    steps: [
      'Lie on one side and stack elbow directly beneath shoulder with feet stacked or staggered.',
      'Lift hips cleanly so your body forms a rigid straight line from head to ankles.',
      'Hold firmly squeezing obliques and glutes without letting hips drift back.',
    ],
    commonMistake: 'Rolling top shoulder or hip forward toward the floor during the hold.',
  },
  'ex-bicycle-crunches': {
    steps: [
      'Lie flat with fingertips lightly behind ears and lower back anchored to the mat.',
      'Lift shoulder blades and rotate opposite shoulder toward bent knee as the other leg extends.',
      'Alternate smoothly with deliberate pause rather than frantic pedaling.',
    ],
    commonMistake: 'Pulling sharply on the back of your neck with interlocked hands.',
  },
  'ex-l-sit-hold': {
    steps: [
      'Press hands firmly into parallettes, bench, or floor and depress shoulders down away from ears.',
      'Lift hips and raise straight legs together until parallel with the ground (L shape).',
      'Hold steady breathing evenly while squeezing quads and abs tightly.',
    ],
    commonMistake: 'Shrugging shoulders up toward the ears and letting the knees bend downward.',
  },
  'ex-toes-to-bar': {
    steps: [
      'Begin in an active hang with tight core and slight lat press into the bar.',
      'Raise straight legs sharply upward while tilting pelvis and leaning shoulders back.',
      'Touch toes lightly to the bar and lower under full control without wild swinging.',
    ],
    commonMistake: 'Generating excessive kipping swing without controlling the downward return.',
  },
  'ex-ab-wheel-rollout': {
    steps: [
      'Kneel on a mat holding the wheel directly beneath shoulders with tailbone tucked.',
      'Roll forward slowly while maintaining a rigid rounded hollow spine and braced abs.',
      'Stop before hips sag, then pull your hips and arms smoothly back to start.',
    ],
    commonMistake: 'Rolling out so far that your lower back arches sharply and takes the load.',
  },

  // Cardio & Conditioning
  'ex-kb-swing': {
    steps: [
      'Stand just wider than shoulders, hinge hips back, and hike the kettlebell between thighs.',
      'Snap hips powerfully forward to tall plank posture, letting arms float to chest height.',
      'Let gravity bring the bell back before hinging sharply into the next crisp swing.',
    ],
    commonMistake: 'Squatting up and down or muscling the bell up using your front shoulders.',
  },
  'ex-kb-snatch': {
    steps: [
      'Hike one kettlebell tightly back between your legs with a flat spine and braced core.',
      'Drive hips explosively forward while pulling the elbow up and punching through overhead.',
      'Absorb the lockout smoothly straight overhead, then guide the bell back down into the hinge.',
    ],
    commonMistake: 'Letting the kettlebell flip over the top and slap hard against your forearm.',
  },
  'ex-burpees': {
    steps: [
      'Drop hands cleanly to the floor in front of feet and kick back into a firm plank.',
      'Lower chest gently to the ground (or hold strong plank) and press back up.',
      'Snap feet forward outside hands and jump smoothly overhead with soft landing.',
    ],
    commonMistake: 'Sagging the lower back into the plank when moving rapidly under fatigue.',
  },
  'ex-high-knees': {
    steps: [
      'Stand tall with core engaged and elbows bent at 90° ready to pump in rhythm.',
      'Drive alternate knees sharply upward toward hip height staying light on balls of feet.',
      'Maintain a crisp rhythmic tempo without leaning backward.',
    ],
    commonMistake: 'Rounding shoulders forward or letting knees barely lift off the ground.',
  },
  'ex-jumping-jacks': {
    steps: [
      'Start upright with feet together and arms resting comfortably by your sides.',
      'Jump feet outward while sweeping arms overhead smoothly in one rhythm.',
      'Hop feet cleanly back together landing quietly on the balls of your feet.',
    ],
    commonMistake: 'Slapping heels hard into the floor on every bounce.',
  },
  'ex-mountain-climbers': {
    steps: [
      'Hold a strong high plank with shoulders stacked directly over wrists and core braced.',
      'Drive one knee briskly toward your chest while keeping the opposite leg straight.',
      'Switch legs rapidly in rhythm while keeping hips level and low.',
    ],
    commonMistake: 'Piking hips high into the air or drifting shoulders backward behind hands.',
  },
  'ex-incline-walk': {
    steps: [
      'Set treadmill incline between 6–12% and choose a brisk sustainable walking pace.',
      'Stand upright with slight natural forward lean from ankles and swing arms freely.',
      'Keep steady rhythmic breathing throughout without holding onto the handrails.',
    ],
    commonMistake: 'Gripping the front rails and leaning back, which cuts incline workload sharply.',
  },

  // Gap-fill Exercises (28)
  // Chest
  'ex-incline-barbell-bench': {
    steps: [
      'Set an incline bench to 30°, pinch shoulder blades back, and grip just wider than shoulders.',
      'Unrack and lower the barbell smoothly under control to your upper chest/clavicle.',
      'Press powerfully upward until arms reach full lockout without losing upper-back tightness.',
    ],
    commonMistake: 'Lowering the bar too low toward the stomach or bouncing off the chest.',
  },
  'ex-pec-deck': {
    steps: [
      'Adjust the seat so handles align with mid-chest and keep shoulder blades flat on the pad.',
      'Sweep arms smoothly together with a slight soft elbow bend until handles nearly touch.',
      'Hold a one-second squeeze in the center, then open slowly to a controlled chest stretch.',
    ],
    commonMistake: 'Letting the shoulders roll forward off the pad at the end of each rep.',
  },
  'ex-db-pullover': {
    steps: [
      'Lie flat or across a bench holding one dumbbell vertically above your chest with both hands.',
      'Keep a gentle bend in your elbows and arc the weight backward behind your head.',
      'Stop at a comfortable stretch, then pull the dumbbell back over your chest squeezing lats and pecs.',
    ],
    commonMistake: 'Overarching the lower back aggressively as the arms travel overhead.',
  },

  // Back & Traps
  'ex-db-shrugs': {
    steps: [
      'Stand tall holding heavy dumbbells at your sides with arms straight and chest lifted.',
      'Elevate your shoulders straight up toward your ears without rolling them forward.',
      'Pause briefly at the peak contraction, then lower smoothly into a gentle stretch.',
    ],
    commonMistake: 'Rolling shoulders in big circles instead of pulling straight up and down.',
  },
  'ex-barbell-shrugs': {
    steps: [
      'Grip the barbell just outside thighs, stand tall with braced core and neutral neck.',
      'Shrug your shoulders straight upward powerfully while keeping elbows fully straight.',
      'Hold one beat at the top, then lower slowly under full control.',
    ],
    commonMistake: 'Jerking knees or bending elbows to heave excessive weight upward.',
  },
  'ex-back-extension': {
    steps: [
      'Set the hip pad just below your hip creases and lock ankles securely behind the rollers.',
      'Cross arms over chest, hinge smoothly downward keeping your spine neutral.',
      'Squeeze glutes and lower back to rise cleanly until your body forms a straight line.',
    ],
    commonMistake: 'Hyperextending past straight line into an aggressive lower-back arch at the top.',
  },

  // Legs & Glutes
  'ex-barbell-hip-thrust': {
    steps: [
      'Rest your upper back across a sturdy bench with a padded barbell placed over your hip crease.',
      'Plant feet hip-width apart so shins stand vertical at the top of the lift.',
      'Drive through heels to lift hips to full lockout, tuck chin slightly, and squeeze glutes hard.',
    ],
    commonMistake: 'Overarching the lower back instead of finishing the rep with a posterior pelvic tilt.',
  },
  'ex-leg-extension': {
    steps: [
      'Align your knees cleanly with the machine pivot and rest the shin pad above your ankles.',
      'Grip the side handles tightly to keep hips anchored firmly to the seat.',
      'Extend legs smoothly to straight lockout, pause briefly, and lower slowly under control.',
    ],
    commonMistake: 'Kicking explosively upward and letting the weight stack crash down.',
  },
  'ex-lying-leg-curl': {
    steps: [
      'Lie face down with knees just off the bench edge and pad resting behind lower calves.',
      'Press hips gently into the bench and curl your heels smoothly toward your glutes.',
      'Pause briefly at peak squeeze, then lower slowly all the way down with tension.',
    ],
    commonMistake: 'Lifting your hips off the pad to yank the weight up with the lower back.',
  },
  'ex-hack-squat': {
    steps: [
      'Rest shoulders snugly under the pads, press your entire back flush, and place feet mid-platform.',
      'Unlock safeties and bend knees deeply under control until thighs pass parallel.',
      'Drive evenly through mid-foot and heels to return tall without locking knees violently.',
    ],
    commonMistake: 'Letting your lower back curl off the pad or heels lift at the bottom.',
  },
  'ex-wall-sit': {
    steps: [
      'Lean your back flat against a sturdy wall and walk feet forward until shoulder-width apart.',
      'Slide downward until hips and knees sit at roughly 90° with knees stacked over ankles.',
      'Press your lower back into the wall, keep hands off thighs, and hold breathing evenly.',
    ],
    commonMistake: 'Bracing hands on your thighs or letting knees drift far ahead of toes.',
  },

  // Shoulders
  'ex-reverse-pec-deck': {
    steps: [
      'Sit facing the machine pad with chest braced and seat adjusted so arms sit parallel to the floor.',
      'Sweep arms backward in a wide arc keeping elbows softly bent and shoulders down.',
      'Squeeze rear delts briefly at the back, then return smoothly without slamming the stack.',
    ],
    commonMistake: 'Shrugging traps upward or leaning backward to heave heavy handles.',
  },
  'ex-cable-front-raise': {
    steps: [
      'Attach a rope or straight handle at the lowest pulley setting and face away from the stack.',
      'Stand tall with braced core and raise your straight arm smoothly to shoulder height.',
      'Lower slowly under control keeping constant cable tension at the bottom.',
    ],
    commonMistake: 'Leaning backward and swinging the hips to toss the handle upward.',
  },
  'ex-landmine-press': {
    steps: [
      'Anchor one end of the barbell in a landmine sleeve and hold the loaded end at shoulder height.',
      'Set a staggered or square athletic stance with core braced and ribs tucked down.',
      'Press upward and slightly forward to smooth arm extension, then lower under control.',
    ],
    commonMistake: 'Tilting or arching backward excessively during the upward press.',
  },

  // Arms & Forearms
  'ex-cable-bicep-curl': {
    steps: [
      'Attach a straight or EZ bar at the lowest pulley and stand tall gripping shoulder-width.',
      'Pin elbows firmly at your sides and curl the bar smoothly upward to shoulder level.',
      'Pause briefly squeezing biceps, then extend slowly maintaining steady cable tension.',
    ],
    commonMistake: 'Rocking the torso back or letting elbows drift far forward.',
  },
  'ex-reverse-barbell-curl': {
    steps: [
      'Grip a barbell with an overhand (pronated) shoulder-width grip and arms straight.',
      'Keep elbows tucked beside ribs and curl smoothly upward targeting forearms and brachialis.',
      'Lower under steady control without letting wrists break downward.',
    ],
    commonMistake: 'Using too much weight and swinging hips forward to initiate the curl.',
  },
  'ex-db-wrist-curl': {
    steps: [
      'Sit on a bench resting your forearms flat on thighs with palms facing up over knees.',
      'Let the dumbbells roll gently toward your fingertips into a forearm stretch.',
      'Curl wrists smoothly upward squeezing forearms, then lower slowly back down.',
    ],
    commonMistake: 'Lifting your forearms off your thighs during the upward wrist curl.',
  },
  'ex-db-tricep-kickback': {
    steps: [
      'Hinge forward with a flat back and bring your upper arms tightly alongside your torso.',
      'Keep upper arms completely still and extend forearms backward until straight.',
      'Squeeze triceps for a full second at lockout, then bend elbows back to 90°.',
    ],
    commonMistake: 'Dropping the elbow downward and swinging the dumbbell like a pendulum.',
  },
  'ex-farmers-walk': {
    steps: [
      'Pick up a pair of heavy dumbbells safely with a flat back and stand tall.',
      'Pull shoulders back and down, brace your core tight, and keep eyes straight ahead.',
      'Walk briskly with short controlled steps while keeping the weights from swinging.',
    ],
    commonMistake: 'Slouching shoulders forward or leaning sideways as grip fatigues.',
  },

  // Core
  'ex-cable-woodchopper': {
    steps: [
      'Set the pulley high (or low), stand sideways, and grasp the handle with both hands.',
      'Pivot your back foot softly as you pull the handle diagonally across your body.',
      'Control the return back to the start position while resisting sudden twisting.',
    ],
    commonMistake: 'Yanking with only your arms instead of rotating through the torso and hips.',
  },
  'ex-pallof-press': {
    steps: [
      'Set a cable or band at chest height, step sideways to create tension, and hold at sternum.',
      'Brace abs and glutes firmly, then press hands straight out in front of your chest.',
      'Hold 1–2 seconds resisting rotational pull, then draw hands smoothly back to chest.',
    ],
    commonMistake: 'Letting the cable twist your shoulders or hips toward the anchor.',
  },
  'ex-v-ups': {
    steps: [
      'Lie flat on your back with straight legs together and arms extended overhead.',
      'Simultaneously lift torso and straight legs to meet in a crisp V shape at the top.',
      'Lower smoothly under control back to the mat without crashing heels down.',
    ],
    commonMistake: 'Bending knees heavily or swinging arms aggressively to skip ab tension.',
  },
  'ex-flutter-kicks': {
    steps: [
      'Lie on your back with lower spine pressed tightly into the mat and hands beside hips.',
      'Raise straight legs just a few inches off the floor and brace your core hard.',
      'Alternate crisp small up-and-down kicks keeping legs straight and breathing steady.',
    ],
    commonMistake: 'Letting your lower back arch off the floor as your legs fatigue.',
  },

  // Cardio & Circuits
  'ex-jump-rope': {
    steps: [
      'Hold handles lightly near hip level with elbows close to your ribs and shoulders relaxed.',
      'Turn the rope smoothly using crisp wrist circles rather than wide arm swings.',
      'Hop just high enough on the balls of your feet to clear the rope cleanly each turn.',
    ],
    commonMistake: 'Jumping way too high or landing heavily flat-footed.',
  },
  'ex-battle-ropes': {
    steps: [
      'Drop into a strong athletic quarter-squat with chest tall and a loose grip on both ends.',
      'Drive arms rapidly up and down in alternating waves reaching all the way to the anchor.',
      'Keep hips quiet and breathe rhythmically throughout the entire work interval.',
    ],
    commonMistake: 'Standing straight upright or letting lower back bounce with every wave.',
  },
  'ex-rowing-machine': {
    steps: [
      'Sit tall at the catch with shins vertical, arms straight, and slight forward torso hinge.',
      'Drive explosively through your legs first, then swing torso slightly back and pull to lower ribs.',
      'Recover in reverse order: arms forward, hinge hips, then bend knees calmly to the catch.',
    ],
    commonMistake: 'Pulling with the arms before your legs finish driving back.',
  },
  'ex-kb-thruster': {
    steps: [
      'Clean kettlebell(s) to the rack position with elbows tucked and feet shoulder-width apart.',
      'Squat smoothly downward until thighs reach parallel while keeping chest tall.',
      'Drive powerfully upward and use leg momentum to press cleanly straight overhead.',
    ],
    commonMistake: 'Pausing at the top of the squat and turning it into two disconnected moves.',
  },
  'ex-bear-crawl': {
    steps: [
      'Start on hands and toes with shoulders over wrists and knees hovering 1 inch off the floor.',
      'Step forward smoothly moving opposite hand and foot together in short controlled strides.',
      'Keep your back completely flat and hips level as if balancing a cup on your spine.',
    ],
    commonMistake: 'Letting hips shoot high in the air or letting knees drift wide outward.',
  },
};
